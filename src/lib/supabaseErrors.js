// Converte errori di rete, RLS e vincoli Postgres in messaggi leggibili
export function formatSupabaseError(err, fallbackMessage = "Si è verificato un errore imprevisto.") {
  if (!err) return fallbackMessage;

  const code = String(err?.code || "").toUpperCase();
  const message = String(err?.message || "").toLowerCase();

  // Errori di rete o timeout del browser
  if (
    message.includes("failed to fetch") ||
    message.includes("networkerror") ||
    message.includes("load failed") ||
    message.includes("fetch failed")
  ) {
    return "Errore di connessione di rete. Controlla la linea e riprova.";
  }

  // Permessi negati / Row Level Security
  if (code === "42501" || message.includes("row-level security")) {
    return "Operazione non consentita dai permessi del profilo.";
  }

  // Violazione vincolo unicità (es. doppia delega attiva)
  if (code === "23505") {
    return "Esiste già un record compatibile con questa richiesta.";
  }

  // Violazione chiave esterna (es. socio o attività non più valida)
  if (code === "23503") {
    return "Riferimento non valido o non più presente nel database.";
  }

  return fallbackMessage;
}
