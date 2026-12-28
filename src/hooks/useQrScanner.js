import { useEffect } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { supabase } from "@/lib/supabase";

// Gestisce fotocamera QR, verifica autorizzazione volontario e tasto indietro del browser
export function useQrScanner({
  user,
  setUser,
  scanning,
  setScanning,
  manualInput,
  setManualInput,
  onScanSuccess,
  setModalAlert,
  isAuthValid,
  overlays,
}) {
  const {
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
  } = overlays;

  // Avvio e pulizia della fotocamera html5-qrcode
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
              onScanSuccess(decodedText);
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
  }, [scanning, manualInput, onScanSuccess, setScanning]);

  // Gestione tasto indietro del browser per chiudere modali e scanner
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

    if (selectedMembre || showLogModal || showExitModal || scanning || feedback) {
      window.history.pushState(null, null, window.location.pathname);
    }

    window.addEventListener("popstate", handleBackButton);
    return () => window.removeEventListener("popstate", handleBackButton);
  }, [
    selectedMembre,
    showLogModal,
    showExitModal,
    scanning,
    feedback,
    showMassEmailModal,
    showLogsExportModal,
    showAttivitaModal,
    setSelectedMembre,
    setShowLogModal,
    setShowExitModal,
    setScanning,
    setFeedback,
    setShowMassEmailModal,
  ]);

  const startScanner = async () => {
    const tipologia = user?.tipologia_socio?.toUpperCase();

    if (tipologia === "ADMIN" || tipologia === "STAFF") {
      setManualInput(false);
      setScanning(true);
      return;
    }

    if (tipologia === "VOLONTARIO") {
      try {
        const { data, error } = await supabase
          .from("membres")
          .select("auth_scan_active, auth_scan_expires_at, tipologia_socio")
          .eq("id", user.id)
          .single();

        if (error) throw error;

        const updatedUser = { ...user, ...data };
        localStorage.setItem("unisp_user", JSON.stringify(updatedUser));
        setUser(updatedUser);

        if (isAuthValid(updatedUser)) {
          setManualInput(false);
          setScanning(true);
        } else {
          setModalAlert({
            title: "ACCESSO NEGATO",
            message:
              "Autorizzazione scaduta o non attiva. Contatta l'amministratore.",
          });
        }
      } catch (err) {
        console.error("Errore verifica live volontario:", err);
        alert("Errore di connessione. Riprova.");
      }
      return;
    }

    setModalAlert({
      title: "NON AUTORIZZATO",
      message: "Solo lo staff e i volontari autorizzati possono usare lo scanner.",
    });
  };

  return { startScanner };
}
