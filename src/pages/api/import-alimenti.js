import { createClient } from "@supabase/supabase-js";

// Client Supabase lato server per importare alimenti e scrivere nei log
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
    console.error("Errore salvataggio log import-alimenti:", err);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  if (!supabaseAdmin) {
    return res.status(500).json({ error: "Configurazione Supabase server mancante" });
  }

  const { data, attivitaId, operatorId, operatorName } = req.body;

  if (!Array.isArray(data) || data.length === 0) {
    return res.status(400).json({ error: "Nessun alimento da importare" });
  }

  // Recupera l'attività APERTA se attivitaId non è stato passato esplicitamente
  let resolvedAttivitaId = attivitaId;
  if (!resolvedAttivitaId) {
    const { data: attivitaAperta, error: attErr } = await supabaseAdmin
      .from("attivita")
      .select("id")
      .eq("stato", "APERTA")
      .order("data_attivita", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (attErr) {
      return res.status(500).json({ error: attErr.message });
    }
    resolvedAttivitaId = attivitaAperta?.id || null;
  }

  if (!resolvedAttivitaId) {
    return res.status(400).json({
      error: "Nessuna attività APERTA trovata per associare gli alimenti",
    });
  }

  // Prepara le righe per la tabella 'alimenti' secondo il nuovo schema
  const rowsToInsert = data.map((item) => ({
    attivita_id: resolvedAttivitaId,
    prodotto: item.prodotto,
    quantita: item.quantita,
    unita_metrica: item.unita_metrica,
  }));

  const { error } = await supabaseAdmin.from("alimenti").insert(rowsToInsert);

  if (error) {
    await writeLog({
      operator_id: operatorId || null,
      attivita_id: resolvedAttivitaId,
      operator_name: operatorName || "SYSTEM",
      action: "ALIMENTI_IMPORT_FAILED",
      details: `Errore importazione ${rowsToInsert.length} alimenti: ${error.message}`,
    });
    return res.status(500).json({ error: error.message });
  }

  await writeLog({
    operator_id: operatorId || null,
    attivita_id: resolvedAttivitaId,
    operator_name: operatorName || "SYSTEM",
    action: "ALIMENTI_IMPORT",
    details: `Importati ${rowsToInsert.length} alimenti per attività ${resolvedAttivitaId}`,
  });

  return res.status(200).json({ success: true });
}
