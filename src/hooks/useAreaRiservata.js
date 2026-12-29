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
  const [profileVerified, setProfileVerified] = useState(false);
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

  // Funzione per caricare in parallelo attività aperta, deleghe e soci attivi
  const loadDelegheData = async (memberId) => {
    if (!memberId) return;

    setDelegaError("");

    const [attRes, delRes, ricRes, asDelRes, sociRes] =
      await Promise.allSettled([
        supabase
          .from("attivita")
          .select("id, tipo, data_attivita, ora_attivita, luogo, stato")
          .eq("stato", "APERTA")
          .order("data_attivita", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("deleghe")
          .select(
            "id, delegato_id, stato, data_delega, delegato:membres!deleghe_delegato_id_fkey(id, nome, cognome, email)",
          )
          .eq("delegante_id", memberId)
          .in("stato", ["IN_ATTESA", "ATTIVA"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("deleghe")
          .select(
            "id, delegante_id, stato, data_delega, created_at, delegante:membres!deleghe_delegante_id_fkey(id, nome, cognome, email)",
          )
          .eq("delegato_id", memberId)
          .eq("stato", "IN_ATTESA")
          .order("created_at", { ascending: false }),
        supabase
          .from("deleghe")
          .select("id")
          .eq("delegato_id", memberId)
          .in("stato", ["IN_ATTESA", "ATTIVA"])
          .limit(1),
        supabase
          .from("membres")
          .select("id, nome, cognome, stato, tipologia_socio")
          .eq("stato", "ATTIVO")
          .neq("id", memberId),
      ]);

    const partialErrors = [];

    if (attRes.status === "fulfilled" && !attRes.value.error) {
      setAttivitaCorrente(attRes.value.data || null);
    } else {
      const err =
        attRes.status === "rejected" ? attRes.reason : attRes.value.error;
      console.error("Errore caricamento attività aperta:", err);
      partialErrors.push(err);
    }

    if (delRes.status === "fulfilled" && !delRes.value.error) {
      setDelegazioneCorrente(delRes.value.data || null);
    } else {
      const err =
        delRes.status === "rejected" ? delRes.reason : delRes.value.error;
      console.error("Errore caricamento delega attiva:", err);
      partialErrors.push(err);
    }

    if (ricRes.status === "fulfilled" && !ricRes.value.error) {
      setDelegheRicevute(ricRes.value.data || []);
    } else {
      const err =
        ricRes.status === "rejected" ? ricRes.reason : ricRes.value.error;
      console.error("Errore caricamento deleghe ricevute:", err);
      partialErrors.push(err);
    }

    if (asDelRes.status === "fulfilled" && !asDelRes.value.error) {
      setHasDelegaComeDelegato((asDelRes.value.data || []).length > 0);
    } else {
      const err =
        asDelRes.status === "rejected" ? asDelRes.reason : asDelRes.value.error;
      console.error("Errore controllo deleghe come delegato:", err);
      partialErrors.push(err);
    }

    if (sociRes.status === "fulfilled" && !sociRes.value.error) {
      setSociAttivi(sociRes.value.data || []);
    } else {
      const err =
        sociRes.status === "rejected" ? sociRes.reason : sociRes.value.error;
      console.error("Errore caricamento soci attivi:", err);
      partialErrors.push(err);
    }

    if (partialErrors.length > 0) {
      setDelegaError(
        formatSupabaseError(
          partialErrors[0],
          "Alcuni dati delle deleghe non sono stati aggiornati. Riprova.",
        ),
      );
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

        // Senza sessione Supabase valida non esiste accesso autenticato
        if (!session?.user) {
          localStorage.removeItem("unisp_user");
          if (isMounted) {
            setProfile(null);
            setProfileVerified(false);
            router.replace("/");
          }
          return;
        }

        // Ricarica sempre il profilo aggiornato da Supabase tramite auth_user_id
        const { data: memberProfile, error: profErr } = await supabase
          .from("membres")
          .select("*")
          .eq("auth_user_id", session.user.id)
          .maybeSingle();

        if (profErr) throw profErr;

        if (!memberProfile || memberProfile.stato !== "ATTIVO") {
          localStorage.removeItem("unisp_user");
          await supabase.auth.signOut().catch(() => {});
          if (isMounted) {
            setProfile(null);
            setProfileVerified(false);
            router.replace("/");
          }
          return;
        }

        if (!isMounted) return;
        setProfile(memberProfile);
        setProfileVerified(true);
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
              (att) =>
                !att.data_attivita || att.data_attivita >= dataIscrizione,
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
          setError(
            formatSupabaseError(
              err,
              "Impossibile caricare i dati del profilo.",
            ),
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadMemberData();

    // Sincronizza stato e cache locale quando cambia la sessione auth
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        localStorage.removeItem("unisp_user");
        setProfile(null);
        setProfileVerified(false);
        router.replace("/");
      } else {
        setProfileVerified(false);
        loadMemberData();
      }
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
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
      setDelegaError(
        formatSupabaseError(err, "Errore durante la creazione della delega."),
      );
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
      setDelegaError(
        formatSupabaseError(err, "Errore durante la revoca della delega."),
      );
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
      setDelegaError(
        formatSupabaseError(err, "Errore durante l'accettazione della delega."),
      );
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
      setDelegaError(
        formatSupabaseError(err, "Errore durante il rifiuto della delega."),
      );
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
    profileVerified,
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
