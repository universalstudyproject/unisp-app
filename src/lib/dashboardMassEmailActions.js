import { supabase } from "@/lib/supabase";

// Carica gli allegati su Storage e invia le email personalizzate in sequenza
export async function sendMassEmailAction({
  membriTarget,
  emailForm,
  selectedFiles,
  onProgress,
  createLog,
}) {
  const allegatiUrls = [];

  if (selectedFiles.length > 0) {
    onProgress?.({
      type: "loading",
      message: `Caricamento di ${selectedFiles.length} file...`,
      name: "UPLOAD IN CORSO",
    });

    for (const file of selectedFiles) {
      const fileName = `comunicazioni/${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from("tessere")
        .upload(fileName, file);

      if (!uploadError) {
        const {
          data: { publicUrl },
        } = supabase.storage.from("tessere").getPublicUrl(fileName);
        allegatiUrls.push(publicUrl);
      }
    }
  }

  let counter = 0;
  for (const m of membriTarget) {
    onProgress?.({
      type: "loading",
      message: `Invio: ${counter + 1} di ${membriTarget.length}`,
      name: `${m.nome} ${m.cognome}`,
      bgColor: "bg-blue-600",
    });

    await fetch("/api/send-custom-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: m.email,
        nomeMembro: m.nome,
        subject: emailForm.subject,
        message: emailForm.message.replace(/{nome}/g, m.nome),
        allegatiUrls,
      }),
    });

    counter++;
    if (counter < membriTarget.length) {
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  await createLog(
    "EMAIL_CUSTOM_SENT",
    `Inviate ${counter} email personalizzate. Oggetto: "${emailForm.subject}"`,
  );

  return counter;
}
