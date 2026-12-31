import { supabase } from "@/lib/supabase";

// Verifica se mancano almeno 3 ore all'inizio dell'attività (data_attivita + ora_attivita)
export function isOltreScadenzaDelega(attivita) {
  if (!attivita?.data_attivita || !attivita?.ora_attivita) return false;

  const oraPulita = String(attivita.ora_attivita).slice(0, 8); // "HH:MM:SS"
  const inizioAttivita = new Date(`${attivita.data_attivita}T${oraPulita}`);

  if (Number.isNaN(inizioAttivita.getTime())) return false;

  const limiteMs = inizioAttivita.getTime() - 3 * 60 * 60 * 1000;
  return Date.now() >= limiteMs;
}

// Verifica se il socio presente ha una delega ATTIVA da ritirare per conto di un assente
export async function applicaDelegaAlCheckIn({
  attivitaId,
  dataAttivita,
  delegatoMembreId,
  partecipazioneId,
  operatorId,
  operatorName,
}) {
  // Costruisce il filtro data solo se dataAttivita è valorizzata per evitare errori PostgREST
  let query = supabase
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
    .eq("stato", "ATTIVA");

  if (dataAttivita) {
    query = query.or(`data_delega.is.null,data_delega.eq.${dataAttivita}`);
  }

  if (!partecipazioneId || !delegatoMembreId) return null;

  // Controlla eventuali errori di lettura o RLS sulla tabella deleghe
  const { data: delega, error: delegaError } = await query
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (delegaError) throw delegaError;
  if (!delega) return null;

  const nowIso = new Date().toISOString();

  // Collega la delega alla partecipazione e verifica l'esito dell'aggiornamento
  const { error: updateError } = await supabase
    .from("partecipazioni")
    .update({
      delega_da_membre_id: delega.delegante_id,
      stato: "PRESENTE",
      checked_in_at: nowIso,
      checked_in_by: operatorId || null,
    })
    .eq("id", partecipazioneId);

  if (updateError) throw updateError;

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
      target_name:
        `${delega.delegante?.nome || ""} ${delega.delegante?.cognome || ""}`.trim(),
      action: "DELEGA_USATA",
      details: `Ritiro delegato a membre_id=${delegatoMembreId} (delega_id=${delega.id})`,
    },
  ]);

  return delega;
}

// Carica l'elenco delle deleghe già accettate (esclude IN_ATTESA fino ad accettazione del delegato)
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
    .neq("stato", "IN_ATTESA")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

// Revoca una delega ATTIVA lato staff/admin o socio e registra l'evento nei log
export async function revocaDelega(
  delegaId,
  operatorId = null,
  operatorName = null,
) {
  const { data: updatedDelega, error } = await supabase
    .from("deleghe")
    .update({
      stato: "REVOCATA",
      updated_at: new Date().toISOString(),
    })
    .eq("id", delegaId)
    .eq("stato", "ATTIVA")
    .select(
      `
      id,
      delegante_id,
      delegato_id,
      delegante:membres!deleghe_delegante_id_fkey (nome, cognome),
      delegato:membres!deleghe_delegato_id_fkey (nome, cognome)
    `,
    )
    .maybeSingle();

  if (error) throw error;

  // Registra la revoca nei log senza bloccare il flusso in caso di errore secondario
  try {
    const targetName =
      `${updatedDelega?.delegante?.nome || ""} ${updatedDelega?.delegante?.cognome || ""}`.trim() ||
      null;

    await supabase.from("logs").insert([
      {
        operator_id: operatorId || null,
        target_id: updatedDelega?.delegante_id || null,
        operator_name: operatorName || null,
        target_name: targetName,
        action: "DELEGA_REVOCATA",
        details: `Delega revocata (delega_id=${delegaId}, delegato_id=${updatedDelega?.delegato_id || "n/d"})`,
      },
    ]);
  } catch (logErr) {
    console.error("Errore salvataggio log revocaDelega:", logErr);
  }
}

// Accetta una delega IN_ATTESA lato delegato (membro B) con controllo anti-catena e log
export async function accettaDelega(delegaId, delegatoId, operatorName = null) {
  // Impedisce di accettare se il membro ha già delegato il proprio ritiro
  const { data: propriaDelega, error: propErr } = await supabase
    .from("deleghe")
    .select("id")
    .eq("delegante_id", delegatoId)
    .in("stato", ["IN_ATTESA", "ATTIVA"])
    .maybeSingle();

  if (propErr) throw propErr;
  if (propriaDelega) {
    throw new Error(
      "Non puoi accettare una delega perché hai già una delega in corso o attiva come delegante.",
    );
  }

  const { data: updatedDelega, error } = await supabase
    .from("deleghe")
    .update({
      stato: "ATTIVA",
      updated_at: new Date().toISOString(),
    })
    .eq("id", delegaId)
    .eq("delegato_id", delegatoId)
    .eq("stato", "IN_ATTESA")
    .select(
      `
      id,
      delegante_id,
      delegato_id,
      delegante:membres!deleghe_delegante_id_fkey (nome, cognome),
      delegato:membres!deleghe_delegato_id_fkey (nome, cognome)
    `,
    )
    .maybeSingle();

  if (error) {
    if (error.message?.includes("DELEGA_CHAIN_FORBIDDEN")) {
      throw new Error(
        "Operazione non consentita: catena di deleghe non valida.",
      );
    }
    throw error;
  }

  // Registra l'accettazione nei log
  try {
    const resolvedOperatorName =
      operatorName ||
      `${updatedDelega?.delegato?.nome || ""} ${updatedDelega?.delegato?.cognome || ""}`.trim() ||
      null;
    const targetName =
      `${updatedDelega?.delegante?.nome || ""} ${updatedDelega?.delegante?.cognome || ""}`.trim() ||
      null;

    await supabase.from("logs").insert([
      {
        operator_id: delegatoId || null,
        target_id: updatedDelega?.delegante_id || null,
        operator_name: resolvedOperatorName,
        target_name: targetName,
        action: "DELEGA_ACCETTATA",
        details: `Delega accettata dal delegato (delega_id=${delegaId}, delegante_id=${updatedDelega?.delegante_id || "n/d"})`,
      },
    ]);
  } catch (logErr) {
    console.error("Errore salvataggio log accettaDelega:", logErr);
  }
}

// Rifiuta una delega IN_ATTESA lato delegato (membro B) e registra l'evento nei log
export async function rifiutaDelega(delegaId, delegatoId, operatorName = null) {
  const { data: updatedDelega, error } = await supabase
    .from("deleghe")
    .update({
      stato: "RIFIUTATA",
      updated_at: new Date().toISOString(),
    })
    .eq("id", delegaId)
    .eq("delegato_id", delegatoId)
    .eq("stato", "IN_ATTESA")
    .select(
      `
      id,
      delegante_id,
      delegato_id,
      delegante:membres!deleghe_delegante_id_fkey (nome, cognome),
      delegato:membres!deleghe_delegato_id_fkey (nome, cognome)
    `,
    )
    .maybeSingle();

  if (error) throw error;

  // Registra il rifiuto nei log
  try {
    const resolvedOperatorName =
      operatorName ||
      `${updatedDelega?.delegato?.nome || ""} ${updatedDelega?.delegato?.cognome || ""}`.trim() ||
      null;
    const targetName =
      `${updatedDelega?.delegante?.nome || ""} ${updatedDelega?.delegante?.cognome || ""}`.trim() ||
      null;

    await supabase.from("logs").insert([
      {
        operator_id: delegatoId || null,
        target_id: updatedDelega?.delegante_id || null,
        operator_name: resolvedOperatorName,
        target_name: targetName,
        action: "DELEGA_RIFIUTATA",
        details: `Delega rifiutata dal delegato (delega_id=${delegaId}, delegante_id=${updatedDelega?.delegante_id || "n/d"})`,
      },
    ]);
  } catch (logErr) {
    console.error("Errore salvataggio log rifiutaDelega:", logErr);
  }
}
