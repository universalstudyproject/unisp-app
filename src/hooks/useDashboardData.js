import { useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";

// Gestisce caricamento dati dashboard, sincronizzazione statistiche e persistenza tab
export function useDashboardData({
  activeTab,
  user,
  setMembres,
  setPrenotazioni,
  setAlimenti,
  setStoricoPassaggi,
}) {
  const fetchPrenotazioniOggi = useCallback(async () => {
    const { data, error } = await supabase
      .from("partecipazioni")
      .select(
        `id, checked_in_at, numero_giornaliero, stato, attivita ( tipo ), membres!partecipazioni_membre_id_fkey ( nome, cognome, tipologia_socio )`,
      )
      .order("checked_in_at", { ascending: false });

    if (error) {
      console.error("Erreur de chargement des partecipazioni:", error);
    }
    if (data) setPrenotazioni(data);
  }, [setPrenotazioni]);

  const fetchMembres = useCallback(async () => {
    const { data } = await supabase
      .from("membres")
      .select("*")
      .order("cognome", { ascending: true });
    if (data) setMembres(data);
  }, [setMembres]);

  useEffect(() => {
    if (activeTab === "dashboard" && user) {
      const fetchFreshStats = async () => {
        await fetchMembres();

        const { data: alimentiFreschi } = await supabase
          .from("alimenti")
          .select("*");
        if (alimentiFreschi) setAlimenti(alimentiFreschi);

        // Legge da partecipazioni e normalizza nome_cognome/scanned_at per StatsView
        const { data: passaggiFreschi } = await supabase
          .from("partecipazioni")
          .select(
            "membre_id, checked_in_at, membres!partecipazioni_membre_id_fkey(nome, cognome)",
          );
        if (passaggiFreschi) {
          setStoricoPassaggi(
            passaggiFreschi.map((p) => ({
              ...p,
              scanned_at: p.checked_in_at,
              nome_cognome: p.membres
                ? `${p.membres.nome || ""} ${p.membres.cognome || ""}`.trim()
                : "",
            })),
          );
        }
      };

      fetchFreshStats();
    }
  }, [activeTab, user, fetchMembres, setAlimenti, setStoricoPassaggi]);

  useEffect(() => {
    if (activeTab !== "passages") {
      window.history.pushState(
        { tab: activeTab },
        null,
        window.location.pathname,
      );
    }
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem("unisp_active_tab", activeTab);
  }, [activeTab]);

  return {
    fetchMembres,
    fetchPrenotazioniOggi,
  };
}
