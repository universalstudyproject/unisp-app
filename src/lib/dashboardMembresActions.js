import { supabase } from "@/lib/supabase";

// Abilita lo scanner QR per 48 ore a un volontario
export async function authorizeVolontaireAction({
  id,
  membres = [],
  createLog,
  fetchMembres,
}) {
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 48);
  const target = membres.find((m) => m.id === id);

  await supabase
    .from("membres")
    .update({
      auth_scan_active: true,
      auth_scan_expires_at: expiresAt.toISOString(),
    })
    .eq("id", id);

  await createLog(
    "AUTHORIZE_VOLUNTEER",
    "Abilitato scanner (48h)",
    id,
    `${target?.nome} ${target?.cognome}`,
  );
  await fetchMembres();
}

// Revoca l'autorizzazione allo scanner per un volontario
export async function revokeVolontaireAction({
  id,
  membres = [],
  createLog,
  fetchMembres,
}) {
  const target = membres.find((m) => m.id === id);

  await supabase
    .from("membres")
    .update({ auth_scan_active: false, auth_scan_expires_at: null })
    .eq("id", id);

  await createLog(
    "REVOKE_VOLUNTEER",
    "Revocata autorizzazione",
    id,
    `${target?.nome} ${target?.cognome}`,
  );
  await fetchMembres();
}

// Aggiorna un campo del socio e sincronizza stato locale e modale dettaglio
export async function updateMembreFieldAction({
  membreId,
  field,
  newValue,
  selectedMembre,
  setMembres,
  setSelectedMembre,
  setIsProcessing,
  createLog,
}) {
  setIsProcessing(true);
  try {
    const oldValue = selectedMembre?.[field];
    await supabase
      .from("membres")
      .update({ [field]: newValue })
      .eq("id", membreId);

    await createLog(
      `UPDATE_${field.toUpperCase()}`,
      `Da ${oldValue} a ${newValue}`,
      membreId,
      `${selectedMembre?.nome} ${selectedMembre?.cognome}`,
    );

    setMembres((prev) =>
      prev.map((m) => (m.id === membreId ? { ...m, [field]: newValue } : m)),
    );
    setSelectedMembre((prev) => (prev ? { ...prev, [field]: newValue } : prev));
  } finally {
    setIsProcessing(false);
  }
}

// Invia nuovamente via email il QR code a un singolo socio
export async function resendSingleQrEmail({ member, onFeedback, createLog }) {
  onFeedback({ type: "loading", message: `Invio in corso a ${member.nome}...` });

  try {
    const res = await fetch("/api/send-single-qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: member.id }),
    });

    const data = await res.json();

    if (data.success) {
      onFeedback({
        type: "success",
        message: "Email inviata con successo!",
      });
      await createLog(
        "EMAIL_SINGLE_SENT",
        `Inviato manualmente QR a ${member.nome} ${member.cognome}`,
      );
    } else {
      throw new Error(data.message || "Errore durante l'invio");
    }
  } catch (err) {
    onFeedback({ type: "error", message: `Errore: ${err.message}` });
  }
}
