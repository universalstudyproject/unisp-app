import { supabase } from "@/lib/supabase";

// Verifica se il socio presente ha una delega ATTIVA da ritirare per conto di un assente
export async function applicaDelegaAlCheckIn({
  attivitaId,
  dataAttivita,
  delegatoMembreId,
  partecipazioneId,
  operatorId,
  operatorName,
}) {
  const { data: delega } = await supabase
    .from("deleghe")
    .select(
      `
      id,
      delegante_id,
      data_delega,
      delegante:membres!deleghe_delegante_id_fkey (id, nome, cognome)
    `,
    )
    .eq("delegato_id", delegatoMembreId)
    .eq("stato", "ATTIVA")
    .or(`data_delega.is.null,data_delega.eq.${dataAttivita}`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!delega) return null;

  const nowIso = new Date().toISOString();

  // Collega la delega alla partecipazione
  await supabase
    .from("partecipazioni")
    .update({
      delega_da_membre_id: delega.delegante_id,
      stato: "PRESENTE",
      checked_in_at: nowIso,
      checked_in_by: operatorId || null,
    })
    .eq("id", partecipazioneId);

  // Marca la delega come USATA
  await supabase
    .from("deleghe")
    .update({ stato: "USATA", usata_at: nowIso, updated_at: nowIso })
    .eq("id", delega.id);

  // Incrementa numero_deleghe sull'attività
  const { data: att } = await supabase
    .from("attivita")
    .select("numero_deleghe")
    .eq("id", attivitaId)
    .single();

  await supabase
    .from("attivita")
    .update({ numero_deleghe: (att?.numero_deleghe || 0) + 1 })
    .eq("id", attivitaId);

  // Traccia l'operazione nei log
  await supabase.from("logs").insert([
    {
      operator_id: operatorId || null,
      target_id: delega.delegante_id,
      attivita_id: attivitaId,
      operator_name: operatorName || null,
      target_name: `${delega.delegante?.nome || ""} ${delega.delegante?.cognome || ""}`.trim(),
      action: "DELEGA_USATA",
      details: `Ritiro delegato a membre_id=${delegatoMembreId} (delega_id=${delega.id})`,
    },
  ]);

  return delega;
}

// Carica l'elenco delle deleghe con i dati di delegante e delegato
export async function fetchDelegheList() {
  const { data, error } = await supabase
    .from("deleghe")
    .select(
      `
      id,
      delegante_id,
      delegato_id,
      data_delega,
      stato,
      usata_at,
      created_at,
      updated_at,
      delegante:membres!deleghe_delegante_id_fkey (
        id, nome, cognome, tipologia_socio, stato, codice_qr
      ),
      delegato:membres!deleghe_delegato_id_fkey (
        id, nome, cognome, tipologia_socio, stato, codice_qr
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

// Revoca una delega ATTIVA lato staff/admin
export async function revocaDelega(delegaId) {
  const { error } = await supabase
    .from("deleghe")
    .update({
      stato: "REVOCATA",
      updated_at: new Date().toISOString(),
    })
    .eq("id", delegaId)
    .eq("stato", "ATTIVA");

  if (error) throw error;
}
