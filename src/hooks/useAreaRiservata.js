import { useEffect, useState } from "react";
import {
  accettaDelega,
  rifiutaDelega,
  isOltreScadenzaDelega,
} from "@/lib/deleghe";
import { supabase } from "@/lib/supabase";

// Hook personalizzato per gestire profilo, statistiche personali, storico partecipazioni e deleghe dell'area riservata
export function useAreaRiservata(router) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [partecipazioni, setPartecipazioni] = useState([]);
  const [error, setError] = useState("");
  const [attivitaCorrente, setAttivitaCorrente] = useState(null);

  // Statistiche personali del socio
  const [stats, setStats] = useState({
    presenze: 0,
    assenze: 0,
    tassoPresenza: 0,
    delegheUsateComeDelegante: 0,
    delegheUsateComeDelegato: 0,
  });

  // Stati per la gestione delle deleghe (UNISP)
  const [delegazioneCorrente, setDelegazioneCorrente] = useState(null);
  const [delegheRicevute, setDelegheRicevute] = useState([]);
  const [hasDelegaComeDelegato, setHasDelegaComeDelegato] = useState(false);
  const [sociAttivi, setSociAttivi] = useState([]);
  const [selectedDelegato, setSelectedDelegato] = useState("");
  const [delegaError, setDelegaError] = useState("");
  const [delegaSuccess, setDelegaSuccess] = useState("");
  const [delegaLoading, setDelegaLoading] = useState(false);

  // Funzione per caricare attività in corso, delega attiva e soci attivi
  const loadDelegheData = async (memberId) => {
    if (!memberId) return;

    try {
      // Include ora_attivita per calcolare il limite delle 3 ore prima dell'inizio
      const { data: attData, error: attErr } = await supabase
        .from("attivita")
        .select("id, tipo, data_attivita, ora_attivita, luogo, stato")
        .eq("stato", "APERTA")
        .order("data_attivita", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!attErr) {
        setAttivitaCorrente(attData || null);
      }

      // Carica eventuale delega in corso creata da questo socio (IN_ATTESA o ATTIVA)
      const { data: delData, error: delErr } = await supabase
        .from("deleghe")
        .select(
          "id, delegato_id, stato, data_delega, delegato:membres!deleghe_delegato_id_fkey(id, nome, cognome, email)",
        )
        .eq("delegante_id", memberId)
        .in("stato", ["IN_ATTESA", "ATTIVA"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!delErr) {
        setDelegazioneCorrente(delData || null);
      }

      // Carica le richieste di delega IN_ATTESA ricevute da questo socio (delegato)
      const { data: ricData, error: ricErr } = await supabase
        .from("deleghe")
        .select(
          "id, delegante_id, stato, data_delega, created_at, delegante:membres!deleghe_delegante_id_fkey(id, nome, cognome, email)",
        )
        .eq("delegato_id", memberId)
        .eq("stato", "IN_ATTESA")
        .order("created_at", { ascending: false });

      if (!ricErr) {
        setDelegheRicevute(ricData || []);

        // Verifica se il socio ha già accettato o ha in attesa una delega come delegato
        const { data: asDelegatoData, error: asDelErr } = await supabase
          .from("deleghe")
          .select("id")
          .eq("delegato_id", memberId)
          .in("stato", ["IN_ATTESA", "ATTIVA"])
          .limit(1);

        if (!asDelErr) {
          setHasDelegaComeDelegato((asDelegatoData || []).length > 0);
        }
      }

      // Carica i soci ATTIVI escluso sé stesso per la selezione del delegato
      const { data: sociData, error: sociErr } = await supabase
        .from("membres")
        .select("id, nome, cognome, stato, tipologia_socio")
        .eq("stato", "ATTIVO")
        .neq("id", memberId);

      if (!sociErr && sociData) {
        setSociAttivi(sociData);
      }
    } catch (err) {
      console.error("Errore caricamento deleghe:", err);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // Lettura cache solo lato client dopo il mount
    let cachedProfile = null;
    try {
      const stored = localStorage.getItem("unisp_user");
      if (stored) {
        cachedProfile = JSON.parse(stored);
        if (cachedProfile && isMounted) {
          setProfile(cachedProfile);
          setLoading(false);
          loadDelegheData(cachedProfile.id);
        }
      }
    } catch (e) {
      // Ignora eventuali dati corrotti in localStorage
    }

    const loadMemberData = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        let memberProfile = cachedProfile;

        // Ricarica sempre il profilo aggiornato da Supabase
        if (session?.user) {
          const { data, error: profErr } = await supabase
            .from("membres")
            .select("*")
            .eq("auth_user_id", session.user.id)
            .maybeSingle();

          if (profErr) throw profErr;
          if (data) memberProfile = data;
        } else if (cachedProfile?.id) {
          const { data, error: profErr } = await supabase
            .from("membres")
            .select("*")
            .eq("id", cachedProfile.id)
            .maybeSingle();

          if (profErr) throw profErr;
          if (data) memberProfile = data;
        }

        if (!memberProfile) {
          router.replace("/");
          return;
        }

        if (!isMounted) return;
        setProfile(memberProfile);
        localStorage.setItem("unisp_user", JSON.stringify(memberProfile));

        await loadDelegheData(memberProfile.id);

        const [partRes, attChiuseRes, delDeleganteRes, delDelegatoRes] =
          await Promise.all([
            supabase
              .from("partecipazioni")
              .select(
                "id, attivita_id, checked_in_at, numero_giornaliero, stato, attivita ( tipo, data_attivita, luogo )",
              )
              .eq("membre_id", memberProfile.id)
              .order("checked_in_at", { ascending: false }),
            // Attività di distribuzione chiuse per calcolare le assenze
            supabase
              .from("attivita")
              .select("id, data_attivita")
              .eq("tipo", "DISTRIBUZIONE")
              .eq("stato", "CHIUSA"),
            // Numero deleghe usate come delegante
            supabase
              .from("deleghe")
              .select("id", { count: "exact", head: true })
              .eq("delegante_id", memberProfile.id)
              .eq("stato", "USATA"),
            // Numero deleghe usate come delegato
            supabase
              .from("deleghe")
              .select("id", { count: "exact", head: true })
              .eq("delegato_id", memberProfile.id)
              .eq("stato", "USATA"),
          ]);

        const partList = !partRes.error ? partRes.data || [] : [];
        if (isMounted) {
          setPartecipazioni(partList);
        }

        // Calcola assenze solo sulle distribuzioni chiuse successive all'iscrizione del socio
        const presenzeSet = new Set(
          partList.map((p) => p.attivita_id).filter(Boolean),
        );
        const dataIscrizione = memberProfile.created_at
          ? new Date(memberProfile.created_at).toISOString().split("T")[0]
          : null;

        const distribuzioniChiuse = !attChiuseRes.error
          ? attChiuseRes.data || []
          : [];

        const distribuzioniValide = dataIscrizione
          ? distribuzioniChiuse.filter(
              (att) => !att.data_attivita || att.data_attivita >= dataIscrizione,
            )
          : distribuzioniChiuse;

        const assenzeCount = distribuzioniValide.filter(
          (att) => !presenzeSet.has(att.id),
        ).length;

        const presenzeCount = partList.length;
        const totaleEventi = presenzeCount + assenzeCount;
        const tassoPresenza =
          totaleEventi > 0
            ? Math.round((presenzeCount / totaleEventi) * 100)
            : 0;

        if (isMounted) {
          setStats({
            presenze: presenzeCount,
            assenze: assenzeCount,
            tassoPresenza,
            delegheUsateComeDelegante: delDeleganteRes.count || 0,
            delegheUsateComeDelegato: delDelegatoRes.count || 0,
          });
        }
      } catch (err) {
        console.error("Errore caricamento area riservata:", err);
        if (isMounted) {
          setError("Impossibile caricare i dati del profilo.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadMemberData();
    return () => {
      isMounted = false;
    };
  }, [router]);

  // Gestione creazione delega
  const handleCreaDelega = async (e) => {
    e.preventDefault();
    setDelegaError("");
    setDelegaSuccess("");

    // Blocca la creazione della delega a meno di 3 ore dall'inizio dell'attività
    if (isOltreScadenzaDelega(attivitaCorrente)) {
      setDelegaError(
        "Non è più possibile creare una delega: mancano meno di 3 ore all'inizio dell'attività.",
      );
      return;
    }

    if (!selectedDelegato) {
      setDelegaError("Seleziona un socio ATTIVO a cui delegare il ritiro.");
      return;
    }

    if (selectedDelegato === profile.id) {
      setDelegaError("Non puoi delegare te stesso.");
      return;
    }

    setDelegaLoading(true);
    try {
      // 1. Verifica che il delegato sia effettivamente ATTIVO
      const { data: delegatoCheck, error: degCheckErr } = await supabase
        .from("membres")
        .select("id, stato, nome, cognome")
        .eq("id", selectedDelegato)
        .single();

      if (
        degCheckErr ||
        !delegatoCheck ||
        delegatoCheck.stato?.toUpperCase() !== "ATTIVO"
      ) {
        setDelegaError("Il socio selezionato non è attivo.");
        setDelegaLoading(false);
        return;
      }

      // 2. Controllo duplicati (il delegante non può avere più di una delega IN_ATTESA o ATTIVA)
      const { data: existingActive } = await supabase
        .from("deleghe")
        .select("id")
        .eq("delegante_id", profile.id)
        .in("stato", ["IN_ATTESA", "ATTIVA"])
        .maybeSingle();

      if (existingActive) {
        setDelegaError(
          "Hai già una delega in corso o attiva. Revocala prima di crearne una nuova.",
        );
        setDelegaLoading(false);
        return;
      }

      // 2b. Se l'utente ha già una delega come delegato (IN_ATTESA o ATTIVA), non può delegare
      if (hasDelegaComeDelegato) {
        setDelegaError(
          "Hai già accettato o hai in attesa una delega come delegato: non puoi delegare il tuo ritiro.",
        );
        setDelegaLoading(false);
        return;
      }

      // 3. Controllo catena: evita di delegare chi ha già una delega come delegante
      const { data: chainCheck } = await supabase
        .from("deleghe")
        .select("id")
        .eq("delegante_id", selectedDelegato)
        .in("stato", ["IN_ATTESA", "ATTIVA"])
        .maybeSingle();

      if (chainCheck) {
        setDelegaError(
          "Il socio selezionato ha già una delega in corso e non può ricevere deleghe.",
        );
        setDelegaLoading(false);
        return;
      }

      // 4. Inserimento nuova delega con stato IN_ATTESA
      const dataAttivitaInCorso = attivitaCorrente?.data_attivita || null;

      const { error: insertErr } = await supabase.from("deleghe").insert([
        {
          delegante_id: profile.id,
          delegato_id: selectedDelegato,
          data_delega: dataAttivitaInCorso,
          stato: "IN_ATTESA",
        },
      ]);

      if (insertErr) throw insertErr;

      setDelegaSuccess(
        "Richiesta di delega inviata: diventerà attiva dopo l'accettazione del socio delegato.",
      );
      setSelectedDelegato("");
      await loadDelegheData(profile.id);
    } catch (err) {
      console.error("Errore creazione delega:", err);
      setDelegaError("Errore durante la creazione della delega.");
    } finally {
      setDelegaLoading(false);
    }
  };

  // Gestione revoca delega (valida sia per IN_ATTESA che per ATTIVA)
  const handleRevocaDelega = async (delegaId) => {
    setDelegaError("");
    setDelegaSuccess("");
    setDelegaLoading(true);
    try {
      const { error: updateErr } = await supabase
        .from("deleghe")
        .update({
          stato: "REVOCATA",
          updated_at: new Date().toISOString(),
        })
        .eq("id", delegaId)
        .eq("delegante_id", profile.id)
        .in("stato", ["IN_ATTESA", "ATTIVA"]);

      if (updateErr) throw updateErr;

      setDelegaSuccess("Delega revocata con successo.");
      setDelegazioneCorrente(null);
      await loadDelegheData(profile.id);
    } catch (err) {
      console.error("Errore revoca delega:", err);
      setDelegaError("Errore durante la revoca della delega.");
    } finally {
      setDelegaLoading(false);
    }
  };

  // Gestione accettazione delega ricevuta
  const handleAccettaDelega = async (delegaId) => {
    setDelegaError("");
    setDelegaSuccess("");

    // Blocca l'accettazione della delega IN_ATTESA a meno di 3 ore dall'inizio dell'attività
    if (isOltreScadenzaDelega(attivitaCorrente)) {
      setDelegaError(
        "Non è più possibile accettare una delega: mancano meno di 3 ore all'inizio dell'attività.",
      );
      return;
    }

    setDelegaLoading(true);
    try {
      await accettaDelega(delegaId, profile.id);
      setDelegaSuccess("Delega accettata: ora è ATTIVA.");
      await loadDelegheData(profile.id);
    } catch (err) {
      console.error("Errore accettazione delega:", err);
      setDelegaError("Errore durante l'accettazione della delega.");
    } finally {
      setDelegaLoading(false);
    }
  };

  // Gestione rifiuto delega ricevuta
  const handleRifiutaDelega = async (delegaId) => {
    setDelegaError("");
    setDelegaSuccess("");
    setDelegaLoading(true);
    try {
      await rifiutaDelega(delegaId, profile.id);
      setDelegaSuccess("Delega rifiutata.");
      await loadDelegheData(profile.id);
    } catch (err) {
      console.error("Errore rifiuto delega:", err);
      setDelegaError("Errore durante il rifiuto della delega.");
    } finally {
      setDelegaLoading(false);
    }
  };

  // Gestione uscita dall'applicazione
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Errore signOut:", err);
    } finally {
      localStorage.removeItem("unisp_user");
      localStorage.removeItem("unisp_active_tab");
      window.location.href = "/";
    }
  };

  return {
    loading,
    profile,
    partecipazioni,
    stats,
    error,
    attivitaCorrente,
    delegazioneCorrente,
    delegheRicevute,
    sociAttivi,
    selectedDelegato,
    setSelectedDelegato,
    delegaError,
    delegaSuccess,
    delegaLoading,
    handleCreaDelega,
    handleRevocaDelega,
    handleAccettaDelega,
    handleRifiutaDelega,
    handleLogout,
  };
}
