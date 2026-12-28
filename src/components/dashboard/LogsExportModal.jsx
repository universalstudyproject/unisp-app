import React from "react";

// Modale per selezionare i mesi ed esportare i log in formato file
export default function LogsExportModal({
  isOpen,
  onClose,
  onBackToAdmin,
  monthsList = [],
  selectedMonths = [],
  onToggleMonth,
  onRequestConfirm,
  onDownloadLogs,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-1000 flex items-start pt-28 justify-center p-6 animate-in fade-in duration-300">
      <div
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
        onClick={onClose}
      />
      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-sm rounded-[3rem] p-8 shadow-2xl">
        <h2 className="text-white font-black text-center uppercase tracking-[0.2em] mb-6 text-sm">
          Esporta Logs
        </h2>

        <div className="grid grid-cols-3 gap-2 mb-8">
          {monthsList.map((month, idx) => (
            <button
              type="button"
              key={idx}
              onClick={() => onToggleMonth(idx)}
              className={`py-3 rounded-xl text-[10px] font-bold border transition-all ${
                selectedMonths.includes(idx)
                  ? "bg-emerald-600/20 border-emerald-500 text-emerald-400"
                  : "bg-white/5 border-white/10 text-slate-500"
              }`}
            >
              {month.substring(0, 3)}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              if (selectedMonths.length === 0) {
                onRequestConfirm({
                  title: "Mese Mancante",
                  message:
                    "Seleziona almeno un mese dalla griglia qui sotto per scaricare i log.",
                  color: "amber",
                  onConfirm: () => onRequestConfirm(null),
                });
                return;
              }
              onRequestConfirm({
                title: "Download Log",
                message:
                  "Stai per scaricare i registri attività per i mesi selezionati.",
                color: "emerald",
                onConfirm: () => {
                  onDownloadLogs();
                  onRequestConfirm(null);
                },
              });
            }}
            className="w-full bg-emerald-600 py-4 rounded-2xl font-black text-white uppercase text-[10px] tracking-widest"
          >
            Scarica file log
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onBackToAdmin();
            }}
            className="w-full bg-white/5 py-4 rounded-2xl font-black text-slate-400 uppercase text-[10px] border border-white/10"
          >
            Indietro
          </button>
        </div>
      </div>
    </div>
  );
}
