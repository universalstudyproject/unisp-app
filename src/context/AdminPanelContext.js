import React, { createContext, useCallback, useContext, useState } from "react";
import AdminPanelModal from "@/components/dashboard/AdminPanelModal";

const AdminPanelContext = createContext(null);

export function AdminPanelProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [handlers, setHandlers] = useState({
    onOpenMassEmail: null,
    onOpenAttivita: null,
    onOpenLogsExport: null,
    onRequestGenerateCards: null,
  });

  const openAdminPanel = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeAdminPanel = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Registra i callback gestiti da dashboard.js (es. generazione carte a lotti)
  const registerHandlers = useCallback((nextHandlers) => {
    setHandlers((prev) => ({ ...prev, ...nextHandlers }));
  }, []);

  // Memorizza il valore del contesto per evitare ri-esecuzioni infinite degli effetti
  const contextValue = React.useMemo(
    () => ({
      isAdminPanelOpen: isOpen,
      openAdminPanel,
      closeAdminPanel,
      registerAdminPanelHandlers: registerHandlers,
    }),
    [isOpen, openAdminPanel, closeAdminPanel, registerHandlers],
  );

  return (
    <AdminPanelContext.Provider value={contextValue}>
      {children}

      <AdminPanelModal
        isOpen={isOpen}
        onClose={closeAdminPanel}
        onOpenMassEmail={() => {
          closeAdminPanel();
          if (handlers.onOpenMassEmail) {
            handlers.onOpenMassEmail();
          } else if (typeof window !== "undefined") {
            window.location.href = "/dashboard?panel=mass-email";
          }
        }}
        onOpenAttivita={() => {
          closeAdminPanel();
          if (handlers.onOpenAttivita) {
            handlers.onOpenAttivita();
          } else if (typeof window !== "undefined") {
            window.location.href = "/dashboard?panel=attivita";
          }
        }}
        onOpenLogsExport={() => {
          closeAdminPanel();
          if (handlers.onOpenLogsExport) {
            handlers.onOpenLogsExport();
          } else if (typeof window !== "undefined") {
            window.location.href = "/dashboard?panel=logs";
          }
        }}
        onRequestGenerateCards={() => {
          if (handlers.onRequestGenerateCards) {
            handlers.onRequestGenerateCards();
          } else if (typeof window !== "undefined") {
            window.location.href = "/dashboard?panel=generate-cards";
          }
        }}
      />
    </AdminPanelContext.Provider>
  );
}

export function useAdminPanel() {
  return useContext(AdminPanelContext);
}
