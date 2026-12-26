import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

// Client Supabase con permessi amministrativi (solo lato server)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

// Genera un codice QR deterministico di 6 caratteri dal Codice Fiscale
function generateDeterministicQR(cf) {
  const fullHash = crypto.createHash("sha256").update(cf).digest("hex");

  let startIndex = 0;
  while (fullHash[startIndex] === "0" && startIndex < fullHash.length - 10) {
    startIndex++;
  }

  const subHash = fullHash.substring(startIndex, startIndex + 10);
  const decimalValue = parseInt(subHash, 16);

  let code = decimalValue.toString(36).toUpperCase();

  if (code.startsWith("0")) {
    const alphabet = "ABCDEFGHIJKLMNPQRSTUVWXYZ";
    const replacement = alphabet[cf.length % alphabet.length];
    code = replacement + code.substring(1);
  }

  return code.padEnd(6, "X").substring(0, 6);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metodo non consentito" });
  }

  try {
    const {
      email,
      password,
      nome,
      cognome,
      telefono,
      codice_fiscale,
      tipologia_socio,
      is_studente,
      matricola,
      nome_corso,
      anno_corso,
      certificato_iscrizione_url,
      consenso_privacy,
      documento_id_url,
    } = req.body;

    // 1. Validazione dei campi obbligatori generali
    const cleanEmail = email?.trim().toLowerCase();
    const cleanCF = codice_fiscale?.trim().toUpperCase();
    const cleanNome = nome?.trim();
    const cleanCognome = cognome?.trim();
    const cleanTelefono = telefono
      ?.replace("+39", "")
      .replace(/\s/g, "")
      .trim();

    if (!cleanEmail || !password || !cleanNome || !cleanCognome || !cleanCF) {
      return res
        .status(400)
        .json({ error: "Compila tutti i campi obbligatori" });
    }

    if (!documento_id_url || !documento_id_url.trim()) {
      return res
        .status(400)
        .json({ error: "Il documento d'identità è obbligatorio" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "La password deve contenere almeno 6 caratteri" });
    }

    if (!consenso_privacy) {
      return res
        .status(400)
        .json({ error: "È necessario accettare l'informativa sulla privacy" });
    }

    // Verifica coerenza dei campi studente rispetto al vincolo chk_studente_campi
    const isStudenteFlag = Boolean(is_studente);
    const cleanMatricola = matricola?.trim() || null;
    const cleanNomeCorso = nome_corso?.trim() || null;
    const cleanAnnoCorso = anno_corso?.trim() || null;
    const cleanCertificatoUrl = certificato_iscrizione_url?.trim() || null;

    if (
      isStudenteFlag &&
      (!cleanMatricola ||
        !cleanNomeCorso ||
        !cleanAnnoCorso ||
        !cleanCertificatoUrl)
    ) {
      return res.status(400).json({
        error:
          "Per gli studenti sono obbligatori matricola, corso, anno e certificato di iscrizione",
      });
    }

    // Impedisce la auto-assegnazione di ruoli ADMIN/STAFF
    const allowedRoles = ["PASSIVO", "VOLONTARIO"];
    const safeRole = allowedRoles.includes(tipologia_socio?.toUpperCase())
      ? tipologia_socio.toUpperCase()
      : "PASSIVO";

    // 2. Controllo duplicati in public.membres (Email o Codice Fiscale)
    const { data: existingCF } = await supabaseAdmin
      .from("membres")
      .select("id")
      .eq("codice_fiscale", cleanCF)
      .maybeSingle();

    if (existingCF) {
      return res
        .status(409)
        .json({ error: "Questo Codice Fiscale risulta già registrato" });
    }

    const { data: existingEmail } = await supabaseAdmin
      .from("membres")
      .select("id")
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (existingEmail) {
      return res
        .status(409)
        .json({ error: "Questa email risulta già registrata" });
    }

    // 3. Creazione utente in Supabase Auth
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
      });

    if (authError || !authData?.user) {
      return res
        .status(400)
        .json({ error: authError?.message || "Errore creazione account Auth" });
    }

    const authUserId = authData.user.id;
    const qrCode = generateDeterministicQR(cleanCF);

    // 4. Inserimento profilo in public.membres (collegato tramite auth_user_id)
    const { data: newMember, error: insertError } = await supabaseAdmin
      .from("membres")
      .insert([
        {
          auth_user_id: authUserId,
          email: cleanEmail,
          nome: cleanNome,
          cognome: cleanCognome,
          telefono: cleanTelefono || null,
          codice_fiscale: cleanCF,
          tipologia_socio: safeRole,
          is_studente: isStudenteFlag,
          matricola: isStudenteFlag ? cleanMatricola : null,
          nome_corso: isStudenteFlag ? cleanNomeCorso : null,
          anno_corso: isStudenteFlag ? cleanAnnoCorso : null,
          certificato_iscrizione_url: isStudenteFlag
            ? cleanCertificatoUrl
            : null,
          consenso_privacy: true,
          documento_id_url: documento_id_url.trim(),
          stato: "INATTIVO",
          codice_qr: qrCode,
        },
      ])
      .select("id, email, nome, cognome, stato, tipologia_socio, codice_qr")
      .single();

    // Rollback: elimina l'utente Auth se l'inserimento nella tabella membres fallisce
    if (insertError) {
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
      console.error("Errore inserimento membres:", insertError.message);
      return res
        .status(500)
        .json({ error: "Errore durante il salvataggio del profilo membro" });
    }

        // 5. Log registrazione (non bloccante)
    try {
      await supabaseAdmin.from("logs").insert([
        {
          action: "MEMBER_REGISTERED",
          operator_id: newMember.id,
          operator_name: `${newMember.nome} ${newMember.cognome}`,
          details: `Nuova registrazione (${newMember.tipologia_socio}) in attesa di approvazione`,
          target_id: newMember.id,
          target_name: `${newMember.nome} ${newMember.cognome}`,
        },
      ]);
    } catch (logErr) {
      console.error("Errore salvataggio log registrazione:", logErr);
    }


    return res.status(201).json({
      success: true,
      message:
        "Registrazione completata! Il tuo account è in attesa di approvazione.",
      member: newMember,
    });
  } catch (err) {
    console.error("Errore generale API registrazione:", err);
    return res.status(500).json({ error: "Errore interno del server" });
  }
}
