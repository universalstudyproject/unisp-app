import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

// Gestisce caricamento cloud, realtime deleghe ed eliminazione alimenti per DistribuzioneView
export function useDistribuzioneData({ createLog }) {
  const [alimentiLocali, setAlimentiLocali] = useState([]);
  const [isLoadingCloud, setIsLoadingCloud] = useState(true);
  const [numeroDeleghe, setNumeroDeleghe] = useState(0);
  const [staffCount, setStaffCount] = useState(0);
  const [activeAttivitaId, setActiveAttivitaId] = useState(null);

  const activeAttivitaIdRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Recupera gli alimenti dell'attività aperta o della giornata corrente
  const fetchAlimentiOggi = useCallback(
    async (attivitaIdOverride = null, { silent = false } = {}) => {
      try {
        if (!silent && isMountedRef.current) setIsLoadingCloud(true);

        const targetAttivitaId =
          attivitaIdOverride !== undefined
            ? attivitaIdOverride
            : activeAttivitaIdRef.current;

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        let query = supabase.from("alimenti").select("*");
        if (targetAttivitaId) {
          query = query.eq("attivita_id", targetAttivitaId);
        } else {
          query = query.gte("created_at", startOfDay.toISOString());
        }

        const { data, error } = await query;
        if (!error && Array.isArray(data) && isMountedRef.current) {
          setAlimentiLocali(data);
        }
      } catch (err) {
        console.error("Errore fetch:", err);
      } finally {
        if (!silent && isMountedRef.current) {
          setIsLoadingCloud(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const fetchDelegheAttiveCount = async (dataAttivita) => {
      let query = supabase
        .from("deleghe")
        .select("id", { count: "exact", head: true })
        .eq("stato", "ATTIVA");

      if (dataAttivita) {
        query = query.or(`data_delega.is.null,data_delega.eq.${dataAttivita}`);
      }

      const { count, error } = await query;
      if (!error && count !== null && isMountedRef.current) {
        setNumeroDeleghe(count);
      }
    };

    const fetchAttivitaAperta = async ({ silent = false } = {}) => {
      const { data } = await supabase
        .from("attivita")
        .select("id, data_attivita, ora_attivita")
        .eq("stato", "APERTA")
        .maybeSingle();

      if (!isMountedRef.current) return;

      const nextId = data?.id ?? null;
      activeAttivitaIdRef.current = nextId;
      setActiveAttivitaId(nextId);

      await Promise.all([
        fetchDelegheAttiveCount(data?.data_attivita ?? null),
        fetchAlimentiOggi(nextId, { silent }),
      ]);
    };

    const fetchStaffCount = async () => {
      const { count } = await supabase
        .from("membres")
        .select("*", { count: "exact", head: true })
        .in("tipologia_socio", ["ADMIN", "STAFF"]);

      if (count !== null && isMountedRef.current) {
        setStaffCount(count);
      }
    };

    Promise.all([
      fetchAttivitaAperta({ silent: false }),
      fetchStaffCount(),
    ]);

    const subscription = supabase
      .channel("sync_deleghe_attive")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deleghe" },
        async () => {
          await fetchAttivitaAperta({ silent: true });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [fetchAlimentiOggi]);

  // Elimina dal cloud gli alimenti dell'attività aperta o della giornata corrente
  const handleEliminaCloud = useCallback(async () => {
    try {
      if (isMountedRef.current) setIsLoadingCloud(true);
      const targetAttivitaId = activeAttivitaIdRef.current;
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      let delQuery = supabase.from("alimenti").delete();
      if (targetAttivitaId) {
        delQuery = delQuery.eq("attivita_id", targetAttivitaId);
      } else {
        delQuery = delQuery.gte("created_at", startOfDay.toISOString());
      }
      await delQuery;

      if (createLog) {
        await createLog(
          "DELETE_ALIMENTI",
          "Cancellato l'inventario alimenti odierno",
        );
      }
      if (isMountedRef.current) {
        setAlimentiLocali([]);
      }
    } catch (error) {
      console.error("Errore eliminazione cloud:", error);
    } finally {
      if (isMountedRef.current) {
        setIsLoadingCloud(false);
      }
    }
  }, [createLog]);

  return {
    activeAttivitaId,
    alimentiLocali,
    fetchAlimentiOggi,
    handleEliminaCloud,
    isLoadingCloud,
    numeroDeleghe,
    staffCount,
  };
}
