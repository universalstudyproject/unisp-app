import { supabase } from "@/lib/supabase";
import { fetchAssociazioneConfig } from "@/lib/associazioneConfig";

// Registra il log, chiude la sessione Auth e reindirizza alla home
export async function handleLogoutWithLog(createLog) {
  try {
    await createLog("LOGOUT", "Uscita dal sistema");
  } catch (err) {
    console.error("Errore durante il salvataggio del log di logout:", err);
  }

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Errore durante la disconnessione Supabase Auth:", error);
    }
  } catch (err) {
    console.error("Errore imprevisto durante signOut:", err);
  } finally {
    localStorage.removeItem("unisp_user");
    localStorage.removeItem("unisp_active_tab");
    window.location.href = "/";
  }
}

// Crea una nuova attività APERTA e prepara la bozza email usando la configurazione DB
export async function avviaAttivitaAction({
  attivitaForm,
  createLog,
  setIsProcessing,
  setShowAttivitaModal,
  setEmailForm,
  setAttivitaForm,
  setAttivitaView,
  fetchAttivita,
  setShowMassEmailModal,
  setModalAlert,
}) {
  setIsProcessing(true);
  try {
    const config = await fetchAssociazioneConfig();

    const finalTipo =
      attivitaForm.tipo === "ALTRO"
        ? attivitaForm.tipoCustom.toUpperCase()
        : attivitaForm.tipo;

    const { error } = await supabase
      .from("attivita")
      .insert([
        {
          tipo: finalTipo,
          data_attivita: attivitaForm.data,
          ora_attivita: attivitaForm.ora,
          luogo: attivitaForm.luogo,
          note: attivitaForm.note,
          stato: "APERTA",
        },
      ])
      .select()
      .single();

    if (error) throw error;

    await createLog(
      "AVVIA_ATTIVITA",
      `Avviata nuova attività: ${finalTipo} presso ${attivitaForm.luogo}`,
    );

    const dataFormattata = attivitaForm.data.split("-").reverse().join("/");
    const oreAnticipoText = Number.isFinite(Number(config?.ore_anticipo_delega))
      ? `${Number(config.ore_anticipo_delega)} ore prima dell'inizio`
      : "entro l'orario previsto";
    const contattoSupporto = config?.email_supporto || "";
    const intestazioneFinale = [
      config?.nome_associazione,
      config?.citta,
    ]
      .filter(Boolean)
      .join(" – ");

    setEmailForm({
      subject: `Nuova ${finalTipo} in programma`,
      message: `Vi informiamo che l'attività di ${finalTipo.toLowerCase()} si terrà il ${dataFormattata} alle ore ${attivitaForm.ora}, presso ${attivitaForm.luogo}.\n\nEventuali deleghe devono essere gestite nell'area riservata (${oreAnticipoText})${contattoSupporto ? ` oppure contattando ${contattoSupporto}` : ""}.\n\nInvitiamo chi deve prendere treno/bus o andare a lavoro a presentarsi in anticipo per ricevere i primi numeri.\n\nDurante l'attività, chiediamo la collaborazione di tutti per scaricare i prodotti dal furgone e sistemare i cartoni negli appositi contenitori.\n\n${
        attivitaForm.note ? `${attivitaForm.note}\n\n` : ""
      }Grazie a ciascuno per il supporto${intestazioneFinale ? `\n\n${intestazioneFinale}` : ""}`,
    });

    setAttivitaForm({
      tipo: "DISTRIBUZIONE",
      tipoCustom: "",
      data: new Date().toISOString().split("T")[0],
      ora: new Date().toTimeString().substring(0, 5),
      luogo: "Darsena (via Darsena 81/A)",
      note: "",
    });

    setAttivitaView("list");
    await fetchAttivita();
    setShowAttivitaModal(false);
    setShowMassEmailModal(true);
  } catch (err) {
    console.error(err);
    setModalAlert({
      title: "ERRORE",
      message:
        err?.message || "Impossibile avviare l'attività. Riprova.",
    });
  } finally {
    setIsProcessing(false);
  }
}

// Chiude un'attività e applica avvisi/sospensioni usando le soglie da associazione_config
export async function chiudiAttivitaAction({
  id,
  tipo,
  membres,
  storicoPassaggi,
  currentUser,
  createLog,
  setIsProcessing,
  setModalAlert,
  fetchAttivita,
  fetchMembres,
}) {
  setIsProcessing(true);
  try {
    const config = await fetchAssociazioneConfig();
    const sogliaAvviso = Number(config?.assenze_avviso);
    const sogliaSospensione = Number(config?.assenze_sospensione);

    if (
      !Number.isFinite(sogliaAvviso) ||
      !Number.isFinite(sogliaSospensione)
    ) {
      throw new Error(
        "Soglie assenze non configurate in associazione_config.",
      );
    }

    // 1. Chiude l'attività selezionata
    const { error: closeErr } = await supabase
      .from("attivita")
      .update({ stato: "CHIUSA" })
      .eq("id", id);
    if (closeErr) throw closeErr;

    await createLog("CHIUDI_ATTIVITA", `Chiusa attività: ${tipo}`);

    // 2. Calcola le assenze sui giorni registrati nello storico
    const giorniDiAttivita = [
      ...new Set(
        (storicoPassaggi || []).map((p) => {
          const d = new Date(p.scanned_at);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        }),
      ),
    ];

    const membriAttivi = (membres || []).filter(
      (m) =>
        m.stato?.toUpperCase() === "ATTIVO" &&
        ["VOLONTARIO", "PASSIVO"].includes(
          m.tipologia_socio?.toUpperCase(),
        ),
    );

    const operatorName = currentUser
      ? `${currentUser.nome || ""} ${currentUser.cognome || ""}`.trim()
      : "SYSTEM";

    for (const m of membriAttivi) {
      const dateIscrizione = m.created_at
        ? new Date(m.created_at).setHours(0, 0, 0, 0)
        : 0;
      const fullName = `${m.nome} ${m.cognome}`.toLowerCase();

      const presenze = new Set(
        (storicoPassaggi || [])
          .filter((p) => p.nome_cognome?.toLowerCase() === fullName)
          .map((p) => {
            const d = new Date(p.scanned_at);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          }),
      ).size;

      const attivitaValide = giorniDiAttivita.filter((dateStr) => {
        const [anno, mese, giorno] = dateStr.split("-");
        return (
          new Date(anno, mese - 1, giorno).setHours(0, 0, 0, 0) >=
          dateIscrizione
        );
      }).length;

      const assenze =
        attivitaValide > presenze ? attivitaValide - presenze : 0;

      if (assenze === sogliaAvviso && !m.avviso_inviato) {
        await fetch("/api/notify-absence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "WARNING",
            email: m.email,
            nome: m.nome,
            membreId: m.id,
            attivitaId: id,
            operatorId: currentUser?.id || null,
            operatorName,
          }),
        });
        await supabase
          .from("membres")
          .update({ avviso_inviato: true })
          .eq("id", m.id);
        await createLog(
          "AVVISO_ASSENZE",
          `Inviato avviso per ${assenze} assenze`,
          m.id,
          `${m.nome} ${m.cognome}`,
        );
      } else if (assenze >= sogliaSospensione && !m.sospensione_inviata) {
        await fetch("/api/notify-absence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "SUSPENSION",
            email: m.email,
            nome: m.nome,
            membreId: m.id,
            attivitaId: id,
            operatorId: currentUser?.id || null,
            operatorName,
          }),
        });
        await supabase
          .from("membres")
          .update({
            stato: "SOSPESO",
            sospensione_inviata: true,
          })
          .eq("id", m.id);
        await createLog(
          "SOSPENSIONE_AUTOMATICA",
          `Sospeso automaticamente per ${assenze} assenze`,
          m.id,
          `${m.nome} ${m.cognome}`,
        );
      }
    }

    await fetchAttivita();
    await fetchMembres();
  } catch (err) {
    console.error(err);
    setModalAlert?.({
      title: "ERRORE",
      message: err?.message || "Errore durante la chiusura attività.",
    });
  } finally {
    setIsProcessing(false);
  }
}
