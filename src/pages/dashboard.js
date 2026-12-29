import React, { useCallback, useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { Html5Qrcode } from "html5-qrcode";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/router";
import SubNavBar from "@/components/SubNavBar";
import StatsView from "@/components/dashboard/StatsView";
import AdminPanelModal from "@/components/dashboard/AdminPanelModal";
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
import ProfiloModal from "@/components/dashboard/ProfiloModal";
import AccessoNegatoView from "@/components/dashboard/AccessoNegatoView";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useQrScanner } from "@/hooks/useQrScanner";
import Image from "next/image";
import {
  applicaDelegaAlCheckIn,
  fetchDelegheList,
  revocaDelega,
} from "@/lib/deleghe";

import AdminView from "@/components/dashboard/AdminView";
import PassaggiView from "@/components/dashboard/PassaggiView";
import DistribuzioneView from "@/components/dashboard/DistribuzioneView";
import { processQrCheckIn } from "@/lib/dashboardScanner";

// Importa le funzioni esportate dai moduli helper di dashboard
import { generateSingleCard, generaTutteLeTessere } from "@/lib/dashboardCards";
import {
  authorizeVolontaireAction,
  resendSingleQrEmail,
  revokeVolontaireAction,
  updateMembreFieldAction,
} from "@/lib/dashboardMembresActions";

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

  // Modale profilo personale accessibile a tutti i ruoli dal menu in alto a destra
  const [showProfiloModal, setShowProfiloModal] = useState(false);

  const [filters, setFilters] = useState({
    stati: [],
    ruoli: [],
  });

  // STATI PER I LOG
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedMonths, setSelectedMonths] = useState([new Date().getMonth()]);
  const [showLogsExportModal, setShowLogsExportModal] = useState(false);

  // --- HELPER DE SAUVEGARDE LOCALE ---
  const loadSavedState = (key, defaultValue) => {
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
  };

  // Stati per la gestione deleghe lato STAFF/ADMIN
  const [delegheList, setDelegheList] = useState([]);
  const [delegheLoading, setDelegheLoading] = useState(false);
  // Imposta ATTIVA come filtro predefinito nel registro deleghe
  const [delegaStatoFilter, setDelegaStatoFilter] = useState("ATTIVA");

  // Carica le deleghe quando si apre la tab o al mount per STAFF/ADMIN
  // Mantiene stabile il riferimento per evitare che useCallback/useEffect si riattivino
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

  // --- VARIABLES AVEC MÉMOIRE PERSISTANTE ---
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

  // Avvia la generazione massiva a lotti con feedback live, log e refresh membri
  const handleGenerateCardsBatch = async () => {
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
  };

  const handleChiudiAttivita = async (id, tipo) => {
    setConfirmAction({
      title: "CHIUDI ATTIVITÀ",
      message: `Sei sicuro di voler chiudere questa ${tipo}? Il sistema calcolerà in automatico le assenze, invierà le email di avviso (6) e sospenderà gli utenti (7).`,
      icon: (
        <svg
          className="w-10 h-10 mx-auto mb-4 text-red-500 drop-shadow-[0_0_20px_rgba(239,68,68,0.7)]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      ),
      color: "red",
      onConfirm: async () => {
        setConfirmAction(null);
        setIsProcessing(true);
        try {
          // 1. Chiude l'attività
          await supabase
            .from("attivita")
            .update({ stato: "CHIUSA" })
            .eq("id", id);
          await createLog("CHIUDI_ATTIVITA", `Chiusa attività: ${tipo}`);

          // 2. LOGICA AUTOMATICA ASSENZE (Solo per i membri)
          const giorniDiAttivita = [
            ...new Set(
              storicoPassaggi.map((p) => {
                const d = new Date(p.scanned_at);
                return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              }),
            ),
          ];

          const membriAttivi = membres.filter(
            (m) =>
              m.stato?.toUpperCase() === "ATTIVO" &&
              ["VOLONTARIO", "PASSIVO"].includes(
                m.tipologia_socio?.toUpperCase(),
              ),
          );

          for (const m of membriAttivi) {
            const dateIscrizione = m.created_at
              ? new Date(m.created_at).setHours(0, 0, 0, 0)
              : 0;
            const fullName = `${m.nome} ${m.cognome}`.toLowerCase();

            const presenze = new Set(
              storicoPassaggi
                .filter((p) => p.nome_cognome?.toLowerCase() === fullName)
                .map((p) => {
                  const d = new Date(p.scanned_at);
                  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                }),
            ).size;

            const attivitaValide = giorniDiAttivita.filter((dateStr) => {
              const [anno, mese, giorno] = dateStr.split("-");
              return (
                new Date(anno, mese - 1, giorno).setHours(0, 0, 0, 0) >=
                dateIscrizione
              );
            }).length;

            const assenze =
              attivitaValide > presenze ? attivitaValide - presenze : 0;

            if (assenze === 6 && !m.avviso_inviato) {
              await fetch("/api/notify-absence", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type: "WARNING",
                  email: m.email,
                  nome: m.nome,
                }),
              });
              await supabase
                .from("membres")
                .update({ avviso_inviato: true })
                .eq("id", m.id);
              await createLog(
                "AVVISO_ASSENZE",
                `Inviato avviso per 6 assenze`,
                m.id,
                `${m.nome} ${m.cognome}`,
              );
            } else if (assenze >= 7 && !m.sospensione_inviata) {
              await fetch("/api/notify-absence", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type: "SUSPENSION",
                  email: m.email,
                  nome: m.nome,
                }),
              });
              await supabase
                .from("membres")
                .update({
                  stato: "SOSPESO",
                  sospensione_inviata: true,
                })
                .eq("id", m.id);
              await createLog(
                "SOSPENSIONE_AUTOMATICA",
                `Sospeso automaticamente per 7 assenze`,
                m.id,
                `${m.nome} ${m.cognome}`,
              );
            }
          }

          fetchAttivita();
          fetchMembres();
        } catch (err) {
          console.error(err);
        } finally {
          setIsProcessing(false);
        }
      },
    });
  };

  const fetchAttivita = async () => {
    const { data, error } = await supabase
      .from("attivita")
      .select("*")
      .order("data_attivita", { ascending: false })
      .order("ora_attivita", { ascending: false });

    if (!error && data) {
      setListaAttivita(data);
    }
  };

  useEffect(() => {
    if (showAttivitaModal) {
      fetchAttivita();
      setAttivitaView("list");
    }
  }, [showAttivitaModal]);

  // --- SYNCHRONISATION EN TEMPS RÉEL ---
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

  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [selectedMembre, setSelectedMembre] = useState(null);
  const [manualInput, setManualInput] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [modalAlert, setModalAlert] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [countSent, setCountSent] = useState(0);

  const monthsList = [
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

  // Helper per verificare se un volontario è autorizzato (entro le 48h)
  const isAuthValid = (m) => {
    if (!m.auth_scan_active || !m.auth_scan_expires_at) return false;
    return new Date(m.auth_scan_expires_at) > new Date();
  };

  const toggleMonth = (idx) => {
    setSelectedMonths((prev) =>
      prev.includes(idx) ? prev.filter((m) => m !== idx) : [...prev, idx],
    );
  };

  // --- FUNZIONE DI LOGGING UNIVERSALE ---
  // Mantiene stabile la funzione di logging legata all'utente corrente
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
          await createLog(
            "EMAIL_AUTO_ERROR",
            `Errore durante l'invio batch: ${data.error}`,
          );
        }
      } catch (err) {
        isFinished = true;
        await createLog(
          "EMAIL_AUTO_CRASH",
          `Connessione interrotta: ${err.message}`,
        );
      }
    }

    fetchMembres();
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    setSelectedFiles((prev) => [...prev, ...files]);
  };

  const removeFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStartMassSending = async () => {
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
        icon: (
          <svg
            className="w-10 h-10 mx-auto mb-4 text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.7)]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
        ),
      });
      return;
    }

    if (!emailForm.subject || !emailForm.message) {
      setModalAlert({
        title: "CAMPI MANCANTI",
        message: "Inserisci oggetto e messaggio prima di inviare.",
        icon: (
          <svg
            className="w-10 h-10 mx-auto mb-4 text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.7)]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125"
            />
          </svg>
        ),
      });
      return;
    }

    setConfirmAction({
      title: "AVVIA INVIO MASSIVO",
      message: `Stai per inviare questa e-mail a ${membriTarget.length} persone. Procedere?`,
      icon: (
        <svg
          className="w-10 h-10 mx-auto mb-4 text-blue-400 drop-shadow-[0_0_20px_rgba(96,165,250,0.7)]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
          />
        </svg>
      ),
      color: "blue",
      onConfirm: async () => {
        setConfirmAction(null);
        setShowMassEmailModal(false);
        setIsProcessing(true);

        const allegatiUrls = [];
        try {
          if (selectedFiles.length > 0) {
            setFeedback({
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
            setFeedback({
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
                allegatiUrls: allegatiUrls,
              }),
            });

            counter++;
            if (counter < membriTarget.length) {
              await new Promise((r) => setTimeout(r, 5000));
            }
          }

          setFeedback({
            type: "success",
            message: `Inviate ${counter} email con successo!`,
            icon: (
              <svg
                className="w-16 h-16 text-emerald-400 mx-auto"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            ),
            bgColor: "bg-emerald-600",
          });
          await createLog(
            "EMAIL_CUSTOM_SENT",
            `Inviate ${counter} email personalizzate. Oggetto: "${emailForm.subject}"`,
          );
        } catch (err) {
          console.error("Errore:", err);
          setFeedback({
            type: "error",
            message: "Errore durante l'invio.",
            icon: (
              <svg
                className="w-16 h-16 text-white mx-auto"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            ),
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

  const handleSingleCardGeneration = (member) =>
    generateSingleCard({
      member,
      onFeedback: setFeedback,
      createLog,
      fetchMembres,
    });

  const downloadMonthlyLogs = () =>
    downloadMonthlyLogsFile({
      selectedMonths,
      monthsList,
      onCloseModal: () => setShowLogModal(false),
      onProcessing: setIsProcessing,
      createLog,
    });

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

  const { fetchMembres, fetchPrenotazioniOggi } = useDashboardData({
    activeTab,
    user,
    setMembres,
    setPrenotazioni,
    setAlimenti,
    setStoricoPassaggi,
  });

  useEffect(() => {
    if (activeTab === "dashboard" && user) {
      const fetchFreshStats = async () => {
        fetchMembres();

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
  }, [activeTab, user, fetchMembres]);

  const authorizeVolontaire = (id) =>
    authorizeVolontaireAction({ id, membres, createLog, fetchMembres });

  const revokeVolontaire = (id) =>
    revokeVolontaireAction({ id, membres, createLog, fetchMembres });

  const updateMembreField = (membreId, field, newValue) =>
    updateMembreFieldAction({
      membreId,
      field,
      newValue,
      selectedMembre,
      setMembres,
      setSelectedMembre,
      setIsProcessing,
      createLog,
    });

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

  const reSendSingleEmail = (member) =>
    resendSingleQrEmail({ member, onFeedback: setFeedback, createLog });

  /* suite 3 */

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
      if (scanner) {
        try {
          if (scanner.isScanning) {
            scanner
              .stop()
              .catch((err) => console.log("Arrêt scanner ignoré:", err));
          }
        } catch (err) {
          console.log("Le scanner n'était pas encore prêt à être arrêté.");
        }
      }
    };
  }, [scanning, manualInput, handleScanSuccess]);

  useEffect(() => {
    let isMounted = true;
    setMounted(true);

    // Legge l'eventuale cache solo per un primo rendering non autorizzante
    let cachedUser = null;
    try {
      const storedUser = localStorage.getItem("unisp_user");
      if (storedUser) cachedUser = JSON.parse(storedUser);
    } catch (err) {
      console.error("Errore parsing unisp_user:", err);
      localStorage.removeItem("unisp_user");
    }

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
      // Verifica sempre la sessione Supabase Auth prima di caricare i dati
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.user) {
        await clearAndRedirect();
        return;
      }

      if (cachedUser && isMounted) {
        setUser(cachedUser);
      }

      // Recupera il profilo fresco tramite auth_user_id (fonte di verità)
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
        supabase
          .from("alimenti")
          .select("*")
          .then(({ data }) => {
            if (isMounted && data) setAlimenti(data);
          });
        // Sostituisce la query su passaggi con partecipazioni allineata alla FK membre_id
        supabase
          .from("partecipazioni")
          .select(
            "membre_id, checked_in_at, membres!partecipazioni_membre_id_fkey(nome, cognome)",
          )
          .then(({ data }) => {
            if (!isMounted) return;
            setStoricoPassaggi(
              (data || []).map((p) => ({
                ...p,
                scanned_at: p.checked_in_at,
                nome_cognome: p.membres
                  ? `${p.membres.nome || ""} ${p.membres.cognome || ""}`.trim()
                  : "",
              })),
            );
          });
      }
    };

    initDashboard();

    // Sincronizza l'uscita o il cambio sessione con il localStorage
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

  useEffect(() => {
    const handleBackButton = (e) => {
      if (
        selectedMembre ||
        showLogModal ||
        showExitModal ||
        scanning ||
        feedback ||
        showMassEmailModal ||
        showLogsExportModal ||
        showAttivitaModal
      ) {
        e.preventDefault();

        if (showMassEmailModal) {
          setShowMassEmailModal(false);
          setShowLogModal(true);
        } else {
          setSelectedMembre(null);
          setShowLogModal(false);
          setShowExitModal(false);
          setScanning(false);
          setFeedback(null);
        }

        window.history.pushState(null, null, window.location.pathname);
      }
    };

    if (
      selectedMembre ||
      showLogModal ||
      showExitModal ||
      scanning ||
      feedback
    ) {
      window.history.pushState(null, null, window.location.pathname);
    }

    window.addEventListener("popstate", handleBackButton);

    return () => {
      window.removeEventListener("popstate", handleBackButton);
    };
  }, [
    selectedMembre,
    showLogModal,
    showExitModal,
    scanning,
    feedback,
    showMassEmailModal,
    showLogsExportModal,
    showAttivitaModal,
  ]);

  // --- BLOCAGE DE SÉCURITÉ POUR LES MEMBRES NON ACTIFS ---
  const isVolontarioOrPassivo = ["VOLONTARIO", "PASSIVO"].includes(
    user?.tipologia_socio?.toUpperCase(),
  );
  const isNotActive = user?.stato?.toUpperCase() !== "ATTIVO";

  const ruoloCorrente = user?.tipologia_socio?.toUpperCase();
  const isStaff = ruoloCorrente === "STAFF" || ruoloCorrente === "ADMIN";
  const isAdmin = ruoloCorrente === "ADMIN";
  const isVolontario = ruoloCorrente === "VOLONTARIO";
  const isPassivo = ruoloCorrente === "PASSIVO";
  const canViewOpsTabs = isStaff || isVolontario;

  const filteredMembres = membres.filter((m) => {
    const matchesSearch = `${m.nome} ${m.cognome}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    if (filter === "ALL") return matchesSearch;
    if (filter === "STAFF")
      return (
        matchesSearch &&
        (m.tipologia_socio?.toUpperCase() === "STAFF" ||
          m.tipologia_socio?.toUpperCase() === "ADMIN")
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

  const handleLogout = async () => {
    try {
      await createLog("LOGOUT", "Uscita dal sistema");
    } catch (err) {
      console.error("Errore durante il salvataggio del log di logout:", err);
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("Errore durante la disconnessione Supabase Auth:", error);
      }
    } catch (err) {
      console.error("Errore imprevisto durante signOut:", err);
    } finally {
      localStorage.removeItem("unisp_user");
      localStorage.removeItem("unisp_active_tab");
      window.location.href = "/";
    }
  };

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

  if (!mounted || isProcessing) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden">
        <div className="w-48 h-0.75 bg-slate-800 rounded-full overflow-hidden relative">
          <div className="absolute top-0 left-0 h-full bg-blue-500 w-full animate-pulse shadow-[0_0_15px_rgba(59,130,246,0.6)]" />
        </div>
        <span className="mt-6 text-blue-500/40 text-[8px] font-black uppercase tracking-[0.4em]">
          Caricamento
        </span>
      </div>
    );
  }

  if (isVolontarioOrPassivo && isNotActive) {
    return <AccessoNegatoView stato={user?.stato} onLogout={handleLogout} />;
  }

  const handleAvviaAttivita = () =>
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
    });

  return (
    <Layout
      onLogoutClick={() => setShowExitModal(true)}
      onAdminClick={() => {
        setShowLogModal(true);
        setShowMassEmailModal(false);
        setSingleEmailTarget(null);
        setSelectedMembre(null);
        setConfirmAction(null);
        setShowAttivitaModal(false);
        setShowLogsExportModal(false);
      }}
      onProfiloClick={() => setShowProfiloModal(true)}
      onMembriClick={() => {
        setActiveTab("membres");
        setShowMassEmailModal(false);
        setSingleEmailTarget(null);
        setShowLogModal(false);
        setConfirmAction(null);
        setSelectedMembre(null);
        setShowAttivitaModal(false);
        setShowLogsExportModal(false);
      }}
      onStatsClick={() => {
        setActiveTab("stats");
        setShowLogModal(false);
        setSelectedMembre(null);
        setShowMassEmailModal(false);
        setSingleEmailTarget(null);
        setConfirmAction(null);
        setShowAttivitaModal(false);
        setShowLogsExportModal(false);
      }}
    >
      <div className="space-y-6">
        <SubNavBar
          role={user?.tipologia_socio}
          activeTab={activeTab}
          onLogoClick={() => {
            setActiveTab("dashboard");
            setShowAttivitaModal(false);
            setShowMassEmailModal(false);
            setShowLogModal(false);
            setShowLogsExportModal(false);
          }}
          onSelectTab={(tab) => setActiveTab(tab)}
          onOpenArea={() => router.push("/area-riservata")}
        />

        {/* LOGICA D'AFFICHAGE DES ONGLETS */}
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
            authorizeVolontaire={authorizeVolontaire}
            revokeVolontaire={revokeVolontaire}
            updateMembreField={updateMembreField}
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

      <AdminPanelModal
        isOpen={showLogModal}
        onClose={() => setShowLogModal(false)}
        onOpenMassEmail={() => setShowMassEmailModal(true)}
        onOpenAttivita={() => setShowAttivitaModal(true)}
        onOpenLogsExport={() => setShowLogsExportModal(true)}
        onRequestGenerateCards={() =>
          setConfirmAction({
            title: "Genera PDF",
            message:
              "Verrà generato un documento PDF con le tessere fedeltà di tutti i membri attivi.",
            icon: (
              <svg
                className="w-10 h-10 mx-auto mb-4 text-purple-400 drop-shadow-[0_0_20px_rgba(168,85,247,0.7)]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z"
                />
              </svg>
            ),
            color: "purple",
            onConfirm: () => {
              // Avvia la generazione a lotti tramite /api/generate-cards
              handleGenerateCardsBatch();
              setConfirmAction(null);
            },
          })
        }
      />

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
        onAvviaAttivita={handleAvviaAttivita}
      />

      <LogsExportModal
        isOpen={showLogsExportModal}
        onClose={() => setShowLogsExportModal(false)}
        onBackToAdmin={() => setShowLogModal(true)}
        monthsList={monthsList}
        selectedMonths={selectedMonths}
        onToggleMonth={toggleMonth}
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
        onUpdateField={updateMembreField}
        onRequestConfirm={setConfirmAction}
        onOpenSingleEmail={(membre) => {
          setSingleEmailTarget(membre);
          setShowMassEmailModal(true);
        }}
        onGenerateSingleCard={handleSingleCardGeneration}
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
        onFileChange={handleFileChange}
        onRemoveFile={removeFile}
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

      <ProfiloModal
        isOpen={showProfiloModal}
        user={user}
        onClose={() => setShowProfiloModal(false)}
      />
    </Layout>
  );
}
