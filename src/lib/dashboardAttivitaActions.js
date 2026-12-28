import { supabase } from "@/lib/supabase";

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

// Crea una nuova attività APERTA e prepara la bozza email per i soci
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

    setEmailForm({
      subject: `Nuova ${finalTipo} in programma`,
      message: `Vi informiamo che l'attività di ${finalTipo.toLowerCase()} si terrà il ${attivitaForm.data.split("-").reverse().join("/")} alle ore ${attivitaForm.ora}, presso ${attivitaForm.luogo}.\n\nEventuali deleghe devono essere inviate entro le ore 12:00 del giorno stesso all’indirizzo: unisp.spesa@gmail.com\n\nInvitiamo chi deve prendere treno/bus o andare a lavoro a presentarsi in anticipo per ricevere i primi numeri.\n\nDurante l'attività, chiediamo la collaborazione di tutti per scaricare i prodotti dal furgone e sistemare i cartoni negli appositi contenitori.\n\n${
        attivitaForm.note ? `${attivitaForm.note}\n\n` : ""
      }Grazie a ciascuno per il supporto \n\nUNISP – Ferrara`,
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
      message: "Impossibile avviare l'attività. Riprova.",
    });
  } finally {
    setIsProcessing(false);
  }
}
