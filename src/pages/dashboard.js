import React, { useCallback, useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { Html5Qrcode } from "html5-qrcode";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/router";
import SubNavBar from "@/components/SubNavBar";
import StatsView from "@/components/dashboard/StatsView";
import AttivitaModal from "@/components/dashboard/AttivitaModal";
import RegistroDelegheView from "@/components/dashboard/RegistroDelegheView";
import LogsExportModal from "@/components/dashboard/LogsExportModal";
import ExitConfirmModal from "@/components/dashboard/ExitConfirmModal";
import MembroDetailModal from "@/components/dashboard/MembroDetailModal";
import FeedbackModal from "@/components/dashboard/FeedbackModal";
import MassEmailModal from "@/components/dashboard/MassEmailModal";
import QrScannerModal from "@/components/dashboard/QrScannerModal";
import AlertModal from "@/components/dashboard/AlertModal";
import ConfirmActionModal from "@/components/dashboard/ConfirmActionModal";
import AccessoNegatoView from "@/components/dashboard/AccessoNegatoView";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useQrScanner } from "@/hooks/useQrScanner";
import { fetchDelegheList, revocaDelega } from "@/lib/deleghe";
import { useAdminPanel } from "@/context/AdminPanelContext";
import AdminView from "@/components/dashboard/AdminView";
import PassaggiView from "@/components/dashboard/PassaggiView";
import DistribuzioneView from "@/components/dashboard/DistribuzioneView";
import { processQrCheckIn } from "@/lib/dashboardScanner";
import { generateSingleCard, generaTutteLeTessere } from "@/lib/dashboardCards";
import {
  authorizeVolontaireAction,
  resendSingleQrEmail,
  revokeVolontaireAction,
  updateMembreFieldAction,
} from "@/lib/dashboardMembresActions";
import {
  avviaAttivitaAction,
  chiudiAttivitaAction,
  handleLogoutWithLog,
} from "@/lib/dashboardAttivitaActions";
import { sendMassEmailAction } from "@/lib/dashboardMassEmailActions";

const MONTHS_LIST = [
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

function loadSavedState(key, defaultValue) {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return defaultValue;
      }
    }
  }
  return defaultValue;
}

export default function Dashboard() {
  const router = useRouter();
  const [listaAttivita, setListaAttivita] = useState([]);
  const [attivitaView, setAttivitaView] = useState("list");
  const [mounted, setMounted] = useState(false);

  const [prenotazioni, setPrenotazioni] = useState([]);
  const [membres, setMembres] = useState([]);
  const [singleEmailTarget, setSingleEmailTarget] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("unisp_active_tab") || "dashboard";
    }
    return "dashboard";
  });
  const [user, setUser] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [alimenti, setAlimenti] = useState([]);
  const [storicoPassaggi, setStoricoPassaggi] = useState([]);
  const [showExitModal, setShowExitModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);

  const [filters, setFilters] = useState({ stati: [], ruoli: [] });
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedMonths, setSelectedMonths] = useState([new Date().getMonth()]);
  const [showLogsExportModal, setShowLogsExportModal] = useState(false);

  const [delegheList, setDelegheList] = useState([]);
  const [delegheLoading, setDelegheLoading] = useState(false);
  const [delegaStatoFilter, setDelegaStatoFilter] = useState("ATTIVA");

  const [showMassEmailModal, setShowMassEmailModal] = useState(() =>
    loadSavedState("unisp_showMassEmailModal", false),
  );
  const [emailForm, setEmailForm] = useState(() =>
    loadSavedState("unisp_emailForm", { subject: "", message: "" }),
  );
  const [showAttivitaModal, setShowAttivitaModal] = useState(() =>
    loadSavedState("unisp_showAttivitaModal", false),
  );
  const [attivitaForm, setAttivitaForm] = useState(() =>
    loadSavedState("unisp_attivitaForm", {
      tipo: "DISTRIBUZIONE",
      tipoCustom: "",
      data: new Date().toISOString().split("T")[0],
      ora: new Date().toTimeString().substring(0, 5),
      luogo: "Darsena (via Darsena 81/A)",
      note: "",
    }),
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [selectedMembre, setSelectedMembre] = useState(null);
  const [manualInput, setManualInput] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [modalAlert, setModalAlert] = useState(null);

  const loadDeleghe = useCallback(async () => {
    setDelegheLoading(true);
    try {
      const rows = await fetchDelegheList();
      setDelegheList(rows);
    } catch (err) {
      console.error("Errore caricamento deleghe:", err);
    } finally {
      setDelegheLoading(false);
    }
  }, []);

  const createLog = useCallback(
    async (action, details, targetId = null, targetName = null) => {
      let currentUser = user;
      if (!currentUser && typeof window !== "undefined") {
        try {
          currentUser = JSON.parse(localStorage.getItem("unisp_user"));
        } catch (err) {
          console.error("Errore lettura unisp_user:", err);
        }
      }
      if (!currentUser) return;
      try {
        await supabase.from("logs").insert([
          {
            action,
            operator_id: currentUser.id,
            operator_name: `${currentUser.nome} ${currentUser.cognome}`,
            details,
            target_id: targetId,
            target_name: targetName,
          },
        ]);
      } catch (err) {
        console.error("Errore log:", err);
      }
    },
    [user],
  );

  const { fetchMembres, fetchPrenotazioniOggi } = useDashboardData({
    activeTab,
    user,
    setMembres,
    setPrenotazioni,
    setAlimenti,
    setStoricoPassaggi,
  });

  const fetchAttivita = useCallback(async () => {
    const { data, error } = await supabase
      .from("attivita")
      .select("*")
      .order("data_attivita", { ascending: false })
      .order("ora_attivita", { ascending: false });

    if (!error && data) {
      setListaAttivita(data);
    }
  }, []);

  const handleGenerateCardsBatch = useCallback(async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setFeedback({
      type: "loading",
      message: "Avvio generazione tessere a lotti...",
    });

    try {
      const { totalGenerated, failedCount } = await generaTutteLeTessere(
        ({ generated, remaining, failedCount: currentFailed }) => {
          setFeedback({
            type: "loading",
            message: `Generate ${generated} tessere · Rimanenti: ${remaining}${
              currentFailed > 0 ? ` · Errori: ${currentFailed}` : ""
            }`,
          });
        },
      );

      await createLog(
        "GENERATE_CARDS_BATCH",
        `Generazione a lotti completata: ${totalGenerated} tessere generate, ${failedCount} errori.`,
      );
      await fetchMembres();

      setFeedback({
        type: failedCount > 0 ? "error" : "success",
        name: failedCount > 0 ? "COMPLETATO CON AVVISI" : "PROCESSO COMPLETATO",
        message: `Generate ${totalGenerated} tessere${
          failedCount > 0 ? ` (${failedCount} errori residui)` : ""
        }.`,
        bgColor: failedCount > 0 ? "bg-amber-600" : "bg-emerald-600",
      });
    } catch (err) {
      console.error("Errore generazione tessere a lotti:", err);
      setFeedback({
        type: "error",
        name: "ERRORE GENERAZIONE",
        message:
          err?.message || "Impossibile completare la generazione a lotti.",
        bgColor: "bg-red-600",
      });
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, createLog, fetchMembres]);

  const handleChiudiAttivita = (id, tipo) => {
    setConfirmAction({
      title: "CHIUDI ATTIVITÀ",
      message: `Sei sicuro di voler chiudere questa ${tipo}? Il sistema calcolerà in automatico le assenze e applicherà i parametri configurati.`,
      color: "red",
      onConfirm: async () => {
        setConfirmAction(null);
        await chiudiAttivitaAction({
          id,
          tipo,
          membres,
          storicoPassaggi,
          currentUser: user,
          createLog,
          setIsProcessing,
          setModalAlert,
          fetchAttivita,
          fetchMembres,
        });
      },
    });
  };

  const handleStartMassSending = () => {
    const membriTarget = singleEmailTarget
      ? [singleEmailTarget]
      : membres.filter((m) => {
          const matchStato =
            filters.stati.length === 0 ||
            filters.stati.includes(m.stato?.toUpperCase());
          const matchRuolo =
            filters.ruoli.length === 0 ||
            filters.ruoli.includes(m.tipologia_socio?.toUpperCase());
          return matchStato && matchRuolo;
        });

    if (membriTarget.length === 0) {
      setModalAlert({
        title: "NESSUN TARGET",
        message: "Nessun membro corrisponde ai filtri selezionati.",
      });
      return;
    }

    if (!emailForm.subject || !emailForm.message) {
      setModalAlert({
        title: "CAMPI MANCANTI",
        message: "Inserisci oggetto e messaggio prima di inviare.",
      });
      return;
    }

    setConfirmAction({
      title: "AVVIA INVIO MASSIVO",
      message: `Stai per inviare questa e-mail a ${membriTarget.length} persone. Procedere?`,
      color: "blue",
      onConfirm: async () => {
        setConfirmAction(null);
        setShowMassEmailModal(false);
        setIsProcessing(true);
        try {
          const counter = await sendMassEmailAction({
            membriTarget,
            emailForm,
            selectedFiles,
            onProgress: setFeedback,
            createLog,
          });
          setFeedback({
            type: "success",
            message: `Inviate ${counter} email con successo!`,
            bgColor: "bg-emerald-600",
          });
        } catch (err) {
          console.error("Errore:", err);
          setFeedback({
            type: "error",
            message: "Errore durante l'invio.",
            bgColor: "bg-red-600",
          });
        } finally {
          setIsProcessing(false);
          setSelectedFiles([]);
          setFilters({ stati: [], ruoli: [] });
          setSingleEmailTarget(null);
          setEmailForm({ subject: "", message: "" });
        }
      },
    });
  };

  // Esporta i log dal database per i mesi selezionati in formato CSV
  const downloadMonthlyLogs = async () => {
    setIsProcessing(true);
    try {
      // Recupera tutti i log ordinati per data di creazione
      const { data: rows, error } = await supabase
        .from("logs")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Filtra i record in base all'indice mese (0-11) selezionato nella modale
      const filteredRows = (rows || []).filter((row) => {
        if (!row?.created_at) return false;
        const monthIndex = new Date(row.created_at).getMonth();
        return selectedMonths.includes(monthIndex);
      });

      const headers = [
        "id",
        "created_at",
        "action",
        "operator_id",
        "operator_name",
        "target_id",
        "target_name",
        "attivita_id",
        "details",
      ];

      // Esegue l'escape CSV per evitare rotture con virgole, virgolette o a capo
      const escapeCsv = (val) => {
        const str = val === null || val === undefined ? "" : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      };

      const csvContent = [
        headers.join(","),
        ...filteredRows.map((row) =>
          headers.map((col) => escapeCsv(row[col])).join(","),
        ),
      ].join("\n");

      // Avvia il download lato client
      const blob = new Blob(["\uFEFF" + csvContent], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const mesiEtichette = selectedMonths
        .map((idx) => MONTHS_LIST[idx] || idx)
        .join("_");

      link.href = url;
      link.setAttribute("download", `logs_${mesiEtichette}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Registra l'esportazione nella tabella logs
      await createLog(
        "EXPORT_LOGS_CSV",
        `Esportati ${filteredRows.length} log per i mesi: ${mesiEtichette}`,
      );

      setShowLogsExportModal(false);
    } catch (err) {
      console.error("Errore esportazione log:", err);
      setModalAlert({
        title: "ERRORE EXPORT",
        message: err?.message || "Impossibile esportare i log.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (showAttivitaModal) {
      fetchAttivita();
      setAttivitaView("list");
    }
  }, [showAttivitaModal, fetchAttivita]);

  useEffect(() => {
    localStorage.setItem(
      "unisp_showAttivitaModal",
      JSON.stringify(showAttivitaModal),
    );
  }, [showAttivitaModal]);

  useEffect(() => {
    localStorage.setItem("unisp_attivitaForm", JSON.stringify(attivitaForm));
  }, [attivitaForm]);

  useEffect(() => {
    localStorage.setItem(
      "unisp_showMassEmailModal",
      JSON.stringify(showMassEmailModal),
    );
  }, [showMassEmailModal]);

  useEffect(() => {
    localStorage.setItem("unisp_emailForm", JSON.stringify(emailForm));
  }, [emailForm]);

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

  useEffect(() => {
    if (activeTab === "dashboard" && user) {
      fetchMembres();
      supabase
        .from("alimenti")
        .select("*")
        .then(({ data }) => {
          if (data) setAlimenti(data);
        });
      supabase
        .from("partecipazioni")
        .select(
          "membre_id, checked_in_at, membres!partecipazioni_membre_id_fkey(nome, cognome)",
        )
        .then(({ data }) => {
          if (data) {
            setStoricoPassaggi(
              data.map((p) => ({
                ...p,
                scanned_at: p.checked_in_at,
                nome_cognome: p.membres
                  ? `${p.membres.nome || ""} ${p.membres.cognome || ""}`.trim()
                  : "",
              })),
            );
          }
        });
    }
  }, [activeTab, user, fetchMembres]);

  const isAuthValid = (m) => {
    if (!m.auth_scan_active || !m.auth_scan_expires_at) return false;
    return new Date(m.auth_scan_expires_at) > new Date();
  };

  const triggerAutoEmail = async (newMembersCount) => {
    if (newMembersCount <= 0) return;
    await createLog(
      "EMAIL_AUTO_TRIGGER",
      `Inizio invio a lotti per ${newMembersCount} nuovi membri.`,
    );
    let isFinished = false;
    let totalSent = 0;
    while (!isFinished) {
      try {
        const res = await fetch("/api/send-bulk-qr", {
          method: "POST",
          keepalive: true,
        });
        const data = await res.json();
        if (data.success) {
          totalSent += data.count;
          if (data.finished) {
            isFinished = true;
            await createLog(
              "EMAIL_AUTO_SENT",
              `Completato! Inviati correttamente ${totalSent} QR Code.`,
            );
          } else {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        } else {
          isFinished = true;
        }
      } catch {
        isFinished = true;
      }
    }
    fetchMembres();
  };

  const handleScanSuccess = useCallback(
    (qrCode) =>
      processQrCheckIn({
        qrCode,
        createLog,
        onFeedback: setFeedback,
        onRefreshPrenotazioni: fetchPrenotazioniOggi,
        onRefreshDeleghe: loadDeleghe,
      }),
    [createLog, fetchPrenotazioniOggi, loadDeleghe],
  );

  useEffect(() => {
    let scanner = null;
    let isMounted = true;
    if (scanning && !manualInput) {
      scanner = new Html5Qrcode("reader");
      scanner
        .start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            if (isMounted) {
              handleScanSuccess(decodedText);
              setScanning(false);
            }
          },
          () => {},
        )
        .catch((err) => console.error("Erreur caméra:", err));
    }
    return () => {
      isMounted = false;
      if (scanner?.isScanning) {
        scanner.stop().catch(() => {});
      }
    };
  }, [scanning, manualInput, handleScanSuccess]);

  useEffect(() => {
    let isMounted = true;
    setMounted(true);

    const clearAndRedirect = async () => {
      localStorage.removeItem("unisp_user");
      localStorage.removeItem("unisp_active_tab");
      await supabase.auth.signOut().catch(() => {});
      if (isMounted) {
        setUser(null);
        router.replace("/");
      }
    };

    const initDashboard = async () => {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.user) {
        await clearAndRedirect();
        return;
      }
      const { data: freshUser, error: freshErr } = await supabase
        .from("membres")
        .select("*")
        .eq("auth_user_id", session.user.id)
        .maybeSingle();
      if (freshErr || !freshUser || freshUser.stato !== "ATTIVO") {
        await clearAndRedirect();
        return;
      }
      if (!isMounted) return;
      setUser(freshUser);
      localStorage.setItem("unisp_user", JSON.stringify(freshUser));

      const ruolo = freshUser?.tipologia_socio?.toUpperCase();
      if (["STAFF", "ADMIN", "VOLONTARIO"].includes(ruolo)) {
        fetchPrenotazioniOggi();
      }
      if (["STAFF", "ADMIN"].includes(ruolo)) {
        fetchMembres();
        loadDeleghe();
      }
    };

    initDashboard();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        clearAndRedirect();
      }
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [router, fetchMembres, fetchPrenotazioniOggi, loadDeleghe]);

  const handleLogout = () => handleLogoutWithLog(createLog);

  const { startScanner } = useQrScanner({
    user,
    setUser,
    scanning,
    setScanning,
    manualInput,
    setManualInput,
    onScanSuccess: handleScanSuccess,
    setModalAlert,
    isAuthValid,
    overlays: {
      selectedMembre,
      setSelectedMembre,
      showLogModal,
      setShowLogModal,
      showExitModal,
      setShowExitModal,
      feedback,
      setFeedback,
      showMassEmailModal,
      setShowMassEmailModal,
      showLogsExportModal,
      showAttivitaModal,
    },
  });

  const { registerAdminPanelHandlers, closeAdminPanel } = useAdminPanel() || {};

  useEffect(() => {
    if (!registerAdminPanelHandlers) return;
    registerAdminPanelHandlers({
      onOpenMassEmail: () => setShowMassEmailModal(true),
      onOpenAttivita: () => setShowAttivitaModal(true),
      onOpenLogsExport: () => setShowLogsExportModal(true),
      onRequestGenerateCards: () => {
        closeAdminPanel?.();
        setConfirmAction({
          title: "Genera PDF",
          message:
            "Verrà generato un documento PDF con le tessere fedeltà di tutti i membri attivi.",
          color: "purple",
          onConfirm: () => {
            handleGenerateCardsBatch();
            setConfirmAction(null);
          },
        });
      },
    });
  }, [registerAdminPanelHandlers, closeAdminPanel, handleGenerateCardsBatch]);

  useEffect(() => {
    if (!router.isReady) return;
    const allowedTabs = [
      "dashboard",
      "passages",
      "distribuzione",
      "membres",
      "deleghe",
    ];
    const queryTab =
      typeof router.query?.tab === "string" ? router.query.tab : null;
    if (queryTab && allowedTabs.includes(queryTab)) {
      setActiveTab(queryTab);
    }
    if (
      router.query?.panel === "admin" &&
      user?.tipologia_socio?.toUpperCase() === "ADMIN"
    ) {
      setShowLogModal(true);
    }
  }, [router.isReady, router.query?.tab, router.query?.panel, user]);

  if (!mounted || isProcessing) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  const ruoloCorrente = user?.tipologia_socio?.toUpperCase();
  const isAdmin = ruoloCorrente === "ADMIN";
  const canViewOpsTabs = ["STAFF", "ADMIN", "VOLONTARIO"].includes(
    ruoloCorrente,
  );

  if (
    ["VOLONTARIO", "PASSIVO"].includes(ruoloCorrente) &&
    user?.stato?.toUpperCase() !== "ATTIVO"
  ) {
    return <AccessoNegatoView stato={user?.stato} onLogout={handleLogout} />;
  }

  const filteredMembres = membres.filter((m) => {
    const matchesSearch = `${m.nome} ${m.cognome}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    if (filter === "ALL") return matchesSearch;
    if (filter === "STAFF")
      return (
        matchesSearch &&
        ["STAFF", "ADMIN"].includes(m.tipologia_socio?.toUpperCase())
      );
    if (filter === "VOLONTARIO")
      return matchesSearch && m.tipologia_socio?.toUpperCase() === "VOLONTARIO";
    if (filter === "ACCESSI") return matchesSearch && isAuthValid(m);
    return matchesSearch;
  });

  const membriTarget = membres.filter((m) => {
    const matchStato =
      filters.stati.length === 0 ||
      filters.stati.includes(m.stato?.toUpperCase());
    const matchRuolo =
      filters.ruoli.length === 0 ||
      filters.ruoli.includes(m.tipologia_socio?.toUpperCase());
    return matchStato && matchRuolo;
  });

  return (
    <Layout
      onLogoutClick={() => setShowExitModal(true)}
      onAdminClick={() => setShowLogModal(true)}
      onProfiloClick={() => router.push("/profilo")}
      onMembriClick={() => setActiveTab("membres")}
      onStatsClick={() => setActiveTab("stats")}
    >
      <div className="space-y-6">
        <SubNavBar
          role={user?.tipologia_socio}
          activeTab={activeTab}
          onLogoClick={() => setActiveTab("dashboard")}
          onSelectTab={(tab) => setActiveTab(tab)}
          onOpenArea={() => router.push("/area-riservata")}
        />

        {activeTab === "dashboard" ? (
          <StatsView
            membres={membres}
            passaggi={storicoPassaggi}
            alimentiData={alimenti}
            currentUser={user}
          />
        ) : activeTab === "passages" ? (
          <PassaggiView passaggi={prenotazioni} />
        ) : activeTab === "distribuzione" ? (
          <DistribuzioneView
            prenotazioni={prenotazioni}
            user={user}
            membres={membres}
            onOpenDeleghe={() => {
              setActiveTab("deleghe");
              loadDeleghe();
            }}
          />
        ) : activeTab === "membres" ? (
          <AdminView
            membres={filteredMembres}
            filter={filter}
            setFilter={setFilter}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            setSelectedMembre={setSelectedMembre}
            isAuthValid={isAuthValid}
            authorizeVolontaire={(id) =>
              authorizeVolontaireAction({
                id,
                membres,
                createLog,
                fetchMembres,
              })
            }
            revokeVolontaire={(id) =>
              revokeVolontaireAction({ id, membres, createLog, fetchMembres })
            }
            updateMembreField={(membreId, field, newValue) =>
              updateMembreFieldAction({
                membreId,
                field,
                newValue,
                selectedMembre,
                setMembres,
                setSelectedMembre,
                setIsProcessing,
                createLog,
              })
            }
            createLog={createLog}
            triggerAutoEmail={triggerAutoEmail}
          />
        ) : activeTab === "deleghe" ? (
          <RegistroDelegheView
            delegheList={delegheList}
            delegheLoading={delegheLoading}
            delegaStatoFilter={delegaStatoFilter}
            onChangeFilter={setDelegaStatoFilter}
            onRevocaDelega={async (delegaId) => {
              await revocaDelega(delegaId);
              await loadDeleghe();
            }}
          />
        ) : null}
      </div>

      {!scanning && canViewOpsTabs && (
        <button
          type="button"
          onClick={startScanner}
          className="fixed bottom-8 right-8 w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center shadow-xl z-50 active:scale-90 border border-white/10"
        >
          <svg
            className="h-8 w-8 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
            />
          </svg>
        </button>
      )}

      <AttivitaModal
        isOpen={showAttivitaModal}
        onClose={() => setShowAttivitaModal(false)}
        onBackToAdmin={() => {
          setShowAttivitaModal(false);
          setShowLogModal(true);
        }}
        attivitaView={attivitaView}
        setAttivitaView={setAttivitaView}
        listaAttivita={listaAttivita}
        attivitaForm={attivitaForm}
        setAttivitaForm={setAttivitaForm}
        onChiudiAttivita={handleChiudiAttivita}
        onAvviaAttivita={() =>
          avviaAttivitaAction({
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
          })
        }
      />

      <LogsExportModal
        isOpen={showLogsExportModal}
        onClose={() => setShowLogsExportModal(false)}
        onBackToAdmin={() => setShowLogModal(true)}
        monthsList={MONTHS_LIST}
        selectedMonths={selectedMonths}
        onToggleMonth={(idx) =>
          setSelectedMonths((prev) =>
            prev.includes(idx) ? prev.filter((m) => m !== idx) : [...prev, idx],
          )
        }
        onRequestConfirm={setConfirmAction}
        onDownloadLogs={downloadMonthlyLogs}
      />

      <ExitConfirmModal
        isOpen={showExitModal}
        onClose={() => setShowExitModal(false)}
        onConfirmLogout={handleLogout}
      />

      <MembroDetailModal
        membre={selectedMembre}
        isAdmin={isAdmin}
        onClose={() => setSelectedMembre(null)}
        onUpdateField={(membreId, field, newValue) =>
          updateMembreFieldAction({
            membreId,
            field,
            newValue,
            selectedMembre,
            setMembres,
            setSelectedMembre,
            setIsProcessing,
            createLog,
          })
        }
        onRequestConfirm={setConfirmAction}
        onOpenSingleEmail={(membre) => {
          setSingleEmailTarget(membre);
          setShowMassEmailModal(true);
        }}
        onGenerateSingleCard={(member) =>
          generateSingleCard({
            member,
            onFeedback: setFeedback,
            createLog,
            fetchMembres,
          })
        }
      />

      <FeedbackModal feedback={feedback} onClose={() => setFeedback(null)} />

      <MassEmailModal
        isOpen={showMassEmailModal}
        onClose={() => {
          setShowMassEmailModal(false);
          setSingleEmailTarget(null);
        }}
        onBackToAdmin={() => setShowLogModal(true)}
        singleEmailTarget={singleEmailTarget}
        targetCount={membriTarget.length}
        filters={filters}
        setFilters={setFilters}
        emailForm={emailForm}
        setEmailForm={setEmailForm}
        selectedFiles={selectedFiles}
        onFileChange={(e) =>
          setSelectedFiles((prev) => [...prev, ...Array.from(e.target.files)])
        }
        onRemoveFile={(index) =>
          setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
        }
        onSend={handleStartMassSending}
      />

      <QrScannerModal
        isOpen={scanning}
        manualInput={manualInput}
        setManualInput={setManualInput}
        manualCode={manualCode}
        setManualCode={setManualCode}
        onClose={() => setScanning(false)}
        onScanSuccess={handleScanSuccess}
      />

      <AlertModal alert={modalAlert} onClose={() => setModalAlert(null)} />
      <ConfirmActionModal
        action={confirmAction}
        onClose={() => setConfirmAction(null)}
      />
    </Layout>
  );
}
