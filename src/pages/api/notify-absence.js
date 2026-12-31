import nodemailer from "nodemailer";
import { createClient } from "@supabase/supabase-js";

// Client Supabase lato server per leggere la configurazione e registrare i log
const supabaseAdmin =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      )
    : null;

async function writeLog(entry) {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from("logs").insert([entry]);
  } catch (err) {
    console.error("Errore salvataggio log notify-absence:", err);
  }
}

export default async function handler(req, res) {
  // Verifica che il metodo sia POST
  if (req.method !== "POST")
    return res.status(405).json({ message: "Metodo non consentito" });

  const { type, email, nome, membreId, attivitaId, operatorId, operatorName } =
    req.body || {};

  // Controllo presenza email
  if (!email) return res.status(400).json({ message: "Email mancante" });

  // Verifica che il tipo di notifica sia valido (coerente con stato SOSPESO in membres)
  if (!["WARNING", "SUSPENSION"].includes(type)) {
    return res.status(400).json({ message: "Tipo di notifica non valido" });
  }

  // Verifica configurazione server Supabase
  if (!supabaseAdmin) {
    return res
      .status(500)
      .json({ message: "Configurazione Supabase server mancante" });
  }

  // Recupera soglie e dati dell'associazione direttamente dal database
  const { data: config, error: configError } = await supabaseAdmin
    .from("associazione_config")
    .select(
      "nome_associazione, citta, email_supporto, assenze_avviso, assenze_sospensione",
    )
    .limit(1)
    .maybeSingle();

  if (configError || !config) {
    return res.status(500).json({
      message:
        configError?.message ||
        "Configurazione associazione non trovata nel database",
    });
  }

  // Configurazione del trasportatore email
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const isSuspension = type === "SUSPENSION";
  const nomeAssociazione = config.nome_associazione;
  const citta = config.citta;
  const emailSupporto = config.email_supporto;
  const assenzeAvviso = config.assenze_avviso;
  const assenzeSospensione = config.assenze_sospensione;

  const subject = isSuspension
    ? `AVVISO IMPORTANTE: Sospensione Account ${nomeAssociazione} - ${nome}`
    : `Promemoria Assenze ${nomeAssociazione} - ${nome}`;

  // Creazione del contenuto HTML in base al tipo di notifica
  const htmlContent = isSuspension
    ? `
    <div style="font-family: sans-serif; text-align: center; padding: 40px; background-color: #fff1f2;">
      <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 20px; padding: 30px; border: 2px solid #be123c;">
        <h1 style="color: #be123c;">Account Sospeso</h1>
        <p style="color: #444; font-size: 16px;">Ciao <strong>${nome}</strong>,</p>
        <p style="color: #444;">Ti informiamo che hai raggiunto il limite massimo di <b>${assenzeSospensione} assenze</b>.</p>
        <p style="background: #be123c; color: white; padding: 15px; border-radius: 10px; font-weight: bold;">
          Il tuo stato è ora SOSPESO e il tuo QR Code è stato disattivato.
        </p>
        <p style="color: #666; font-size: 13px; margin-top: 20px;">
          Per riattivare la tua iscrizione, ti preghiamo di contattare lo staff di ${nomeAssociazione} (${emailSupporto} · ${citta}).
        </p>
      </div>
    </div>
  `
    : `
    <div style="font-family: sans-serif; text-align: center; padding: 40px; background-color: #fefce8;">
      <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 20px; padding: 30px; border: 2px solid #eab308;">
        <h1 style="color: #854d0e;">Avviso Assenze</h1>
        <p style="color: #444; font-size: 16px;">Ciao <strong>${nome}</strong>,</p>
        <p style="color: #444;">Abbiamo registrato <b>${assenzeAvviso} assenze</b> a tuo nome.</p>
        <p style="color: #854d0e; font-weight: bold;">
          Attenzione: alla prossima assenza (la ${assenzeSospensione}ª), il tuo stato verrà SOSPESO automaticamente.
        </p>
        <p style="color: #666; font-size: 13px; margin-top: 20px;">
          Ti aspettiamo alla prossima attività!
        </p>
      </div>
    </div>
  `;

  try {
    // Invio effettivo dell'email
    await transporter.sendMail({
      from: `"STAFF ${nomeAssociazione}" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: subject,
      html: htmlContent,
    });

    let targetId = membreId || null;
    if (!targetId) {
      const { data: membre } = await supabaseAdmin
        .from("membres")
        .select("id")
        .ilike("email", email.trim().toLowerCase())
        .maybeSingle();
      targetId = membre?.id || null;
    }

    await writeLog({
      operator_id: operatorId || null,
      target_id: targetId,
      attivita_id: attivitaId || null,
      operator_name: operatorName || "SYSTEM",
      target_name: nome || email,
      action:
        type === "SUSPENSION" ? "EMAIL_SUSPENSION_SENT" : "EMAIL_WARNING_SENT",
      details: `Notifica ${type} inviata a ${email}`,
    });

    return res.status(200).json({
      success: true,
      message: `Email di ${type} inviata correttamente`,
    });
  } catch (error) {
    console.error("Errore invio mail:", error);
    await writeLog({
      operator_id: operatorId || null,
      target_id: membreId || null,
      attivita_id: attivitaId || null,
      operator_name: operatorName || "SYSTEM",
      target_name: nome || email || null,
      action: "EMAIL_ABSENCE_FAILED",
      details: `Errore invio ${type || "NOTIFICA"} a ${email || "n/d"}: ${error.message}`,
    });
    return res.status(500).json({ error: error.message });
  }
}
