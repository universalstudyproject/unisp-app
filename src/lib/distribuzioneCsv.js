import Papa from "papaparse";

// Analizza e importa nel cloud il file CSV degli alimenti
export function importAlimentiCsvFile({
  file,
  attivitaId,
  createLog,
  onSuccess,
  onError,
  onFinish,
}) {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    onError?.({
      title: "Formato non valido",
      message: "Per favore, carica esclusivamente file in formato .CSV",
    });
    onFinish?.();
    return;
  }

  const reader = new FileReader();

  reader.onload = (event) => {
    const lines = event.target.result.split("\n");
    const dateRaw =
      lines[1]?.split(",")[0] || new Date().toLocaleDateString("it-IT");

    Papa.parse(lines.slice(2).join("\n"), {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const processed = results.data
          .filter((row) => {
            const prodotto = (row["ALIMENTI"] || "").trim().toUpperCase();
            const quantitaRaw = (row["QUANTITA'"] || "").trim();
            return (
              prodotto !== "" &&
              prodotto !== "EMPTY" &&
              quantitaRaw !== "" &&
              quantitaRaw !== "0"
            );
          })
          .map((item) => {
            const raw = (item["QUANTITA'"] || "").trim();
            const match = raw.match(/(KG|N|PZ)\.?\s*([\d,.]+)/i);

            return {
              prodotto: item["ALIMENTI"].trim(),
              quantita: match ? parseFloat(match[2].replace(",", ".")) : 0,
              unita_metrica: match ? match[1].toUpperCase() : "PZ",
            };
          });

        try {
          const res = await fetch("/api/import-alimenti", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: processed,
              dateFile: dateRaw,
              attivitaId,
            }),
          });

          if (res.ok) {
            if (createLog) {
              await createLog(
                "IMPORT_ALIMENTI",
                `Importato file inventario: ${file.name}`,
              );
            }
            await onSuccess?.();
          }
        } catch (err) {
          console.error("Erreur API de sauvegarde:", err);
        } finally {
          onFinish?.();
        }
      },
    });
  };

  reader.readAsText(file);
}
