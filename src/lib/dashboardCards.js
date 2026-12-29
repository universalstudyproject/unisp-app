// Gestisce la generazione massiva e singola delle tessere socio
export async function generateAllCardsBatch({
  membres = [],
  onFeedback,
  onProcessing,
  createLog,
  fetchMembres,
}) {
  const membriDaProcessare = membres.filter(
    (m) => m.stato === "ATTIVO" && (!m.tessera_url || m.tessera_url === ""),
  );

  if (membriDaProcessare.length === 0) {
    onFeedback({
      type: "info",
      name: "TUTTO AGGIORNATO",
      message: "Tutti i membri attivi possiedono già una tessera socio.",
      bgColor: "bg-blue-600",
    });
    return;
  }

  onProcessing(true);
  let processati = 0;

  try {
    for (let i = 0; i < membriDaProcessare.length; i += 3) {
      const batch = membriDaProcessare.slice(i, i + 3);

      onFeedback({
        type: "loading",
        message: `Generazione in corso: ${i + 1} di ${membriDaProcessare.length}...`,
      });

      await Promise.all(
        batch.map(async (membro) => {
          try {
            const res = await fetch("/api/generate-single-card", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ memberId: membro.id }),
            });
            const data = await res.json();
            if (data.success) processati++;
          } catch (err) {
            console.error(`Errore per ${membro.nome}:`, err);
          }
        }),
      );

      if (i + 3 < membriDaProcessare.length) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    onFeedback({
      type: "success",
      name: "PROCESSO COMPLETATO",
      message: `Inviate ${processati} tessere su ${membriDaProcessare.length}`,
      bgColor: "bg-emerald-600",
    });

    await createLog(
      "GENERATE_CARDS_BATCH",
      `Generate e inviate ${processati} nuove tessere su ${membriDaProcessare.length} richieste.`,
    );

    await fetchMembres();
  } finally {
    onProcessing(false);
  }
}

export async function generateSingleCard({
  member,
  onFeedback,
  createLog,
  fetchMembres,
}) {
  onFeedback({ type: "loading", message: "Generazione in corso..." });

  try {
    const res = await fetch("/api/generate-single-card", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: member.id }),
    });

    const data = await res.json();

    if (data.success) {
      onFeedback({
        type: "success",
        name: "OPERAZIONE RIUSCITA",
        message: "Tessera generata e inviata correttamente!",
        bgColor: "bg-emerald-600",
      });
      await createLog(
        "GENERATE_CARD_SINGLE",
        "Tessera generata e inviata via email",
        member.id,
        `${member.nome} ${member.cognome}`,
      );
      await fetchMembres();
    } else {
      throw new Error(data.message);
    }
  } catch (err) {
    onFeedback({ type: "error", message: "Errore: " + err.message });
  }
}

// Esegue la generazione delle tessere a lotti di 15 per evitare timeout serverless
export async function generaTutteLeTessere(onProgress) {
  let totalGenerated = 0;
  let failedIds = [];
  let done = false;

  while (!done) {
    const res = await fetch("/api/generate-cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 15 }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "Errore durante la generazione a lotti.");
    }

    totalGenerated += data.count || 0;
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      failedIds.push(...data.errors.map((e) => e.id));
    }

    if (onProgress) {
      onProgress({
        generated: totalGenerated,
        remaining: data.remaining ?? 0,
        failedCount: failedIds.length,
      });
    }

    done = Boolean(data.done) || (data.count === 0 && data.remaining === 0);
  }

  // Retry automatico solo sui membri falliti durante il ciclo
  if (failedIds.length > 0) {
    const uniqueFailedIds = [...new Set(failedIds)];
    await fetch("/api/generate-cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        limit: uniqueFailedIds.length,
        memberIds: uniqueFailedIds,
      }),
    });
  }

  return { totalGenerated, failedCount: failedIds.length };
}


