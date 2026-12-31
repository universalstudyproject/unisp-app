import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { loadImage } from "canvas";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const DEFAULT_BATCH_SIZE = 10;
const MAX_BATCH_SIZE = 25;
const CONCURRENCY = 5;

// Suddivide l'array in sottogruppi per limitare la concorrenza verso Storage
function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

// Genera il PDF, carica su Storage e aggiorna tessera_url per un singolo membro
async function generateCardForMember(m, bgImage, annoCorrente) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [85, 120], // Formato tessera grande
  });

  // Aggiunge lo sfondo solo se disponibile
  if (bgImage) {
    doc.addImage(bgImage, "PNG", 0, 0, 85, 120);
  }

  // Genera il QR Code come DataURL
  const qrDataUrl = await QRCode.toDataURL(m.codice_qr, {
    margin: 1,
    width: 400,
  });

  // Inserisce testi e QR
  doc.setTextColor(30, 41, 59); // Slate 800

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(`TESSERA SOCIO ${annoCorrente}`, 42.5, 30, { align: "center" });

  doc.setFontSize(9);
  doc.text(`${String(m.nome || "").toUpperCase()}`, 42.5, 40, {
    align: "center",
  });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Membro ${String(m.tipologia_socio || "").toUpperCase()}`,
    42.5,
    46,
    { align: "center" },
  );

  // QR Code centrale
  doc.addImage(qrDataUrl, "PNG", 22.5, 55, 40, 40);

  // Codice testo
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(String(m.codice_qr || ""), 42.5, 102, {
    align: "center",
    charSpace: 3,
  });

  // Scadenza e note
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(`SCADENZA: 31 DICEMBRE ${annoCorrente}`, 42.5, 110, {
    align: "center",
  });
  doc.text("Presentare questo codice ad ogni accesso.", 42.5, 114, {
    align: "center",
  });

  // Converte il PDF in Buffer e rilascia il riferimento locale a fine funzione
  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));

  // Path deterministico per anno così gli eventuali retry sovrascrivono in modo idempotente
  const fileName = `tessera_${m.id}_${annoCorrente}.pdf`;

  const { error: uploadError } = await supabase.storage
    .from("tessere")
    .upload(fileName, pdfBuffer, {
      contentType: "application/pdf",
      upsert: true,
      cacheControl: "0",
    });

  if (uploadError) throw uploadError;

  const {
    data: { publicUrl },
  } = supabase.storage.from("tessere").getPublicUrl(fileName);

  const { error: updateError } = await supabase
    .from("membres")
    .update({ tessera_url: publicUrl })
    .eq("id", m.id);

  if (updateError) throw updateError;

  return { id: m.id, tessera_url: publicUrl };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  try {
    const rawLimit = Number(req.body?.limit ?? DEFAULT_BATCH_SIZE);
    const limit = Math.min(
      Math.max(Number.isFinite(rawLimit) ? rawLimit : DEFAULT_BATCH_SIZE, 1),
      MAX_BATCH_SIZE,
    );
    const memberIds = Array.isArray(req.body?.memberIds)
      ? req.body.memberIds.filter(Boolean)
      : null;
    const operatorId = req.body?.operatorId || null;
    const operatorName = req.body?.operatorName || "SYSTEM";

    // Recupera solo il lotto richiesto per evitare timeout su 300 membri
    let query = supabase
      .from("membres")
      .select("id, nome, tipologia_socio, codice_qr, tessera_url")
      .eq("stato", "ATTIVO")
      .order("id", { ascending: true });

    if (memberIds && memberIds.length > 0) {
      query = query.in("id", memberIds.slice(0, limit));
    } else {
      query = query.is("tessera_url", null).limit(limit);
    }

    const { data: membres, error: fetchError } = await query;
    if (fetchError) throw fetchError;

    // Conta quanti restano ancora senza tessera per la barra di avanzamento UI
    const { count: remainingCount, error: countError } = await supabase
      .from("membres")
      .select("id", { count: "exact", head: true })
      .eq("stato", "ATTIVO")
      .is("tessera_url", null);

    if (countError) throw countError;

    if (!membres || membres.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        failed: 0,
        remaining: remainingCount ?? 0,
        done: true,
        errors: [],
        message: "Tutte le tessere sono già state generate.",
      });
    }

    // Carica lo sfondo una sola volta; se fallisce non blocca l'intero lotto
    let bgImage = null;
    try {
      const backgroundUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/tessere/template-card.png`;
      bgImage = await loadImage(backgroundUrl);
    } catch (bgErr) {
      console.warn("Sfondo tessera non caricato, uso fallback bianco:", bgErr);
    }

    const annoCorrente = new Date().getFullYear();
    const succeeded = [];
    const errors = [];

    // Elabora il lotto a piccoli gruppi paralleli per proteggere memoria e Storage
    for (const group of chunkArray(membres, CONCURRENCY)) {
      const results = await Promise.allSettled(
        group.map((m) => generateCardForMember(m, bgImage, annoCorrente)),
      );

      results.forEach((result, idx) => {
        const member = group[idx];
        if (result.status === "fulfilled") {
          succeeded.push(result.value);
        } else {
          console.error(`Errore tessera membro ${member.id}:`, result.reason);
          errors.push({
            id: member.id,
            nome: member.nome,
            error: result.reason?.message || "Errore sconosciuto",
          });
        }
      });
    }

    // Registra l'esito del lotto di generazione tessere nei log
    try {
      await supabase.from("logs").insert([
        {
          operator_id: operatorId,
          operator_name: operatorName,
          action: "CARDS_BATCH_GENERATED",
          details: `Lotto tessere anno ${annoCorrente}: generate=${succeeded.length}, fallite=${errors.length}, rimanenti=${Math.max((remainingCount ?? 0) - succeeded.length, 0)}`,
        },
      ]);
    } catch (logErr) {
      console.error("Errore salvataggio log generate-cards:", logErr);
    }

    return res.status(200).json({
      success: errors.length === 0,
      count: succeeded.length,
      failed: errors.length,
      remaining: Math.max((remainingCount ?? 0) - succeeded.length, 0),
      done: (remainingCount ?? 0) - succeeded.length <= 0 && !memberIds,
      errors,
    });
  } catch (err) {
    console.error("Errore Generazione:", err);
    try {
      await supabase.from("logs").insert([
        {
          operator_id: req.body?.operatorId || null,
          operator_name: req.body?.operatorName || "SYSTEM",
          action: "CARDS_BATCH_FAILED",
          details: `Errore generazione lotto tessere: ${err.message}`,
        },
      ]);
    } catch (logErr) {
      console.error("Errore salvataggio log errore generate-cards:", logErr);
    }
    return res.status(500).json({ success: false, error: err.message });
  }
}
