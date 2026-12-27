import { supabase } from "@/lib/supabase";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  const { data, attivitaId } = req.body;

  if (!Array.isArray(data) || data.length === 0) {
    return res.status(400).json({ error: "Nessun alimento da importare" });
  }

  // Recupera l'attività APERTA se attivitaId non è stato passato esplicitamente
  let resolvedAttivitaId = attivitaId;
  if (!resolvedAttivitaId) {
    const { data: attivitaAperta, error: attErr } = await supabase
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

  const { error } = await supabase.from("alimenti").insert(rowsToInsert);

  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ success: true });
}
