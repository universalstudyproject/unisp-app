import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Restituisce i livelli di visibilità accessibili in base al ruolo del socio
function getVisibilitaConsentite(tipologiaSocio) {
  const role = String(tipologiaSocio || "").toUpperCase();
  if (role === "ADMIN") {
    return ["TUTTI", "VOLONTARI", "STAFF", "ADMIN"];
  }
  if (role === "STAFF") {
    return ["TUTTI", "VOLONTARI", "STAFF"];
  }
  if (role === "VOLONTARIO") {
    return ["TUTTI", "VOLONTARI"];
  }
  return ["TUTTI"];
}


// Hook personalizzato per leggere e gestire gli annunci filtrati per ruolo
export function useAnnunci(profile) {
  const [annunci, setAnnunci] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const role = String(profile?.tipologia_socio || "").toUpperCase();
  const canManage = role === "ADMIN" || role === "STAFF";

  // Carica gli annunci consentiti con i dati dell'autore
  const loadAnnunci = useCallback(async () => {
    if (!profile?.id) return;

    setLoading(true);
    setError("");
    try {
      const visibilitaConsentite = getVisibilitaConsentite(
        profile.tipologia_socio,
      );

      const { data, error: fetchErr } = await supabase
        .from("annunci")
        .select(
          "id, created_at, autore_id, titolo, corpo, visibilita, autore:membres!annunci_autore_id_fkey(id, nome, cognome)",
        )
        .in("visibilita", visibilitaConsentite)
        .order("created_at", { ascending: false });

      if (fetchErr) throw fetchErr;
      setAnnunci(data || []);
    } catch (err) {
      console.error("Errore caricamento annunci:", err);
      setError("Impossibile caricare gli annunci.");
    } finally {
      setLoading(false);
    }
  }, [profile?.id, profile?.tipologia_socio]);

  useEffect(() => {
    loadAnnunci();
  }, [loadAnnunci]);

  // Crea un nuovo annuncio (solo ADMIN / STAFF)
  const creaAnnuncio = async ({ titolo, corpo, visibilita }) => {
    if (!canManage) {
      setError("Non hai i permessi per pubblicare annunci.");
      return false;
    }

    const titoloPulito = String(titolo || "").trim();
    const corpoPulito = String(corpo || "").trim();
    if (!titoloPulito || !corpoPulito) {
      setError("Inserisci sia il titolo che il testo dell'annuncio.");
      return false;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { error: insertErr } = await supabase.from("annunci").insert([
        {
          autore_id: profile.id,
          titolo: titoloPulito,
          corpo: corpoPulito,
          visibilita: visibilita || "TUTTI",
        },
      ]);

      if (insertErr) throw insertErr;
      setSuccess("Annuncio pubblicato con successo.");
      await loadAnnunci();
      return true;
    } catch (err) {
      console.error("Errore creazione annuncio:", err);
      setError("Errore durante la pubblicazione dell'annuncio.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Modifica un annuncio esistente (solo ADMIN / STAFF)
  const modificaAnnuncio = async (id, { titolo, corpo, visibilita }) => {
    if (!canManage) {
      setError("Non hai i permessi per modificare gli annunci.");
      return false;
    }

    const titoloPulito = String(titolo || "").trim();
    const corpoPulito = String(corpo || "").trim();
    if (!titoloPulito || !corpoPulito) {
      setError("Inserisci sia il titolo che il testo dell'annuncio.");
      return false;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { error: updateErr } = await supabase
        .from("annunci")
        .update({
          titolo: titoloPulito,
          corpo: corpoPulito,
          visibilita: visibilita || "TUTTI",
        })
        .eq("id", id);

      if (updateErr) throw updateErr;
      setSuccess("Annuncio aggiornato con successo.");
      await loadAnnunci();
      return true;
    } catch (err) {
      console.error("Errore modifica annuncio:", err);
      setError("Errore durante la modifica dell'annuncio.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Elimina un annuncio (solo ADMIN / STAFF)
  const eliminaAnnuncio = async (id) => {
    if (!canManage) {
      setError("Non hai i permessi per eliminare gli annunci.");
      return false;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { error: deleteErr } = await supabase
        .from("annunci")
        .delete()
        .eq("id", id);

      if (deleteErr) throw deleteErr;
      setSuccess("Annuncio eliminato.");
      await loadAnnunci();
      return true;
    } catch (err) {
      console.error("Errore eliminazione annuncio:", err);
      setError("Errore durante l'eliminazione dell'annuncio.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    annunci,
    loading,
    saving,
    error,
    success,
    canManage,
    creaAnnuncio,
    modificaAnnuncio,
    eliminaAnnuncio,
    reloadAnnunci: loadAnnunci,
  };
}
