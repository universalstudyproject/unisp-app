import { supabase } from "@/lib/supabase";

// Gestisce il check-in tramite QR code, eventuale delega ATTIVA e feedback
export async function processQrCheckIn({
  qrCode,
  createLog,
  onFeedback,
  onRefreshPrenotazioni,
  onRefreshDeleghe,
}) {
  // 0. Controllo attività aperta
  const { data: attivitaAperta, error: attErr } = await supabase
    .from("attivita")
    .select("*")
    .eq("stato", "APERTA")
    .maybeSingle();

  if (attErr || !attivitaAperta) {
    onFeedback({
      name: "ERRORE",
      bgColor: "bg-red-600",
      message: "NESSUNA ATTIVITÀ APERTA",
      type: "error",
    });
    return;
  }

  // 1. Ricerca membro tramite codice QR
  const { data: membre } = await supabase
    .from("membres")
    .select("id, nome, cognome, stato, email")
    .eq("codice_qr", qrCode.trim())
    .single();

  if (!membre) {
    onFeedback({
      name: "SCONOSCIUTO",
      bgColor: "bg-slate-900",
      message: "QR NON VALIDO",
      type: "error",
    });
    return;
  }

  const nomComplet = `${membre.nome} ${membre.cognome}`;

  if (membre.stato?.toUpperCase() !== "ATTIVO") {
    onFeedback({
      name: nomComplet,
      bgColor: "bg-red-600",
      message: membre.stato.toUpperCase(),
      type: "error",
    });
    return;
  }

  // 2. Controllo presenza già registrata per l'attività aperta
  const { data: check } = await supabase
    .from("partecipazioni")
    .select("numero_giornaliero")
    .eq("membre_id", membre.id)
    .eq("attivita_id", attivitaAperta.id)
    .maybeSingle();

  if (check) {
    onFeedback({
      name: nomComplet,
      bgColor: "bg-blue-500",
      message:
        attivitaAperta.tipo === "DISTRIBUZIONE"
          ? `GIÀ PASSATO: N° ${check.numero_giornaliero}`
          : "GIÀ REGISTRATO",
      type: "info",
    });
    return;
  }

  // 3. Registrazione nuova partecipazione
  const payload = {
    membre_id: membre.id,
    attivita_id: attivitaAperta.id,
    stato: "PRESENTE",
    checked_in_at: new Date().toISOString(),
  };

  if (attivitaAperta.tipo !== "DISTRIBUZIONE") {
    payload.numero_giornaliero = null;
  }

  const { data: newPrenotazione, error: insErr } = await supabase
    .from("partecipazioni")
    .insert([payload])
    .select("id, numero_giornaliero")
    .single();

  if (insErr || !newPrenotazione) return;

  const numero = newPrenotazione.numero_giornaliero;
  let delegaUsata = null;

  // Controlla se il socio scansionato ha una delega ATTIVA da ritirare
  if (attivitaAperta.tipo === "DISTRIBUZIONE") {
    let delegaQuery = supabase
      .from("deleghe")
      .select(
        `
        id,
        delegante_id,
        data_delega,
        delegante:membres!deleghe_delegante_id_fkey (id, nome, cognome)
      `,
      )
      .eq("delegato_id", membre.id)
      .eq("stato", "ATTIVA");

    if (attivitaAperta.data_attivita) {
      delegaQuery = delegaQuery.or(
        `data_delega.is.null,data_delega.eq.${attivitaAperta.data_attivita}`,
      );
    }

    const { data: delegaAttiva } = await delegaQuery
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (delegaAttiva) {
      const nowIso = new Date().toISOString();

      await supabase
        .from("partecipazioni")
        .update({ delega_da_membre_id: delegaAttiva.delegante_id })
        .eq("id", newPrenotazione.id);

      await supabase
        .from("deleghe")
        .update({ stato: "USATA", usata_at: nowIso, updated_at: nowIso })
        .eq("id", delegaAttiva.id);

      await supabase
        .from("attivita")
        .update({
          numero_deleghe: (attivitaAperta.numero_deleghe || 0) + 1,
        })
        .eq("id", attivitaAperta.id);

      delegaUsata = delegaAttiva;
    }
  }

  // 4. Feedback, log e notifica email
  if (attivitaAperta.tipo === "DISTRIBUZIONE") {
    const deleganteNome = delegaUsata?.delegante
      ? `${delegaUsata.delegante.nome} ${delegaUsata.delegante.cognome}`
      : null;

    await createLog(
      delegaUsata ? "DELEGA_USATA" : "SCAN_SUCCESS",
      deleganteNome
        ? `Ingresso N° ${numero} + delega usata per ${deleganteNome} (delega_id=${delegaUsata.id})`
        : `Ingresso registrato: N° ${numero} (Attività: ${attivitaAperta.tipo})`,
      delegaUsata?.delegante_id || membre.id,
      deleganteNome || nomComplet,
    );

    fetch("/api/notify-entry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: membre.email,
        nome: membre.nome,
        numero_giornaliero: numero,
      }),
    }).catch((e) => console.error("Errore invio email conferma:", e));

    onFeedback({
      name: deleganteNome
        ? `${nomComplet} (DELEGA: ${deleganteNome})`
        : nomComplet,
      bgColor: "bg-green-600",
      message: deleganteNome
        ? `ENTRATA VALIDA: N° ${numero} · RITIRO ANCHE PER ${deleganteNome}`
        : `ENTRATA VALIDA: N° ${numero}`,
      type: "success",
    });
  } else {
    await createLog(
      "PRESENZA_REGISTRATA",
      `Presenza registrata (Attività: ${attivitaAperta.tipo})`,
      membre.id,
      nomComplet,
    );

    onFeedback({
      name: nomComplet,
      bgColor: "bg-green-600",
      message: "",
      type: "success",
    });
  }

  await onRefreshPrenotazioni();
  if (delegaUsata && onRefreshDeleghe) {
    await onRefreshDeleghe();
  }

  setTimeout(() => onFeedback(null), 4000);
}
