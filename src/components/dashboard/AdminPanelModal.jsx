import React from "react";

// Modale principale del pannello admin per azioni rapide
export default function AdminPanelModal({
  isOpen,
  onClose,
  onOpenMassEmail,
  onOpenAttivita,
  onOpenLogsExport,
  onOpenConfig,
  onRequestGenerateCards,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-1000 flex items-start pt-28 justify-center p-6 animate-in fade-in duration-300">
      <div
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
        onClick={onClose}
      />
      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-sm rounded-[3rem] p-8 shadow-2xl">
        <h2 className="text-white font-black text-center uppercase tracking-[0.2em] mb-8 text-sm">
          Pannello Admin
        </h2>

        <div className="flex flex-col gap-3 mb-8">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMassEmail();
            }}
            className="w-full bg-blue-600/10 border border-blue-500/30 py-4 rounded-2xl font-black text-blue-400 uppercase text-[10px] tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
            Invia Email Massive
          </button>

          <button
            type="button"
            onClick={onRequestGenerateCards}
            className="w-full bg-purple-600/10 border border-purple-500/30 py-4 rounded-2xl font-black text-purple-400 uppercase text-[10px] tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
                d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2"
              />
            </svg>
            Genera Carte Fedeltà
          </button>
        </div>

        <div className="flex flex-col gap-3 pt-6 border-t border-white/5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAttivita();
            }}
            className="w-full bg-amber-500/10 border border-amber-500/30 py-4 rounded-2xl font-black text-amber-400 uppercase text-[10px] tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            Gestione Attività
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLogsExport();
            }}
            className="w-full bg-emerald-500/10 border border-emerald-500/30 py-4 rounded-2xl font-black text-emerald-400 uppercase text-[10px] tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            Gestione Logs
          </button>

          {typeof onOpenConfig === "function" && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenConfig();
              }}
              className="w-full bg-indigo-500/10 border border-indigo-500/30 py-4 rounded-2xl font-black text-indigo-400 uppercase text-[10px] tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3"
            >
              Configurazione Associazione
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full bg-white/5 py-4 mt-2 rounded-2xl font-black text-slate-400 uppercase text-[10px] border border-white/10 active:scale-95 transition-all"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
