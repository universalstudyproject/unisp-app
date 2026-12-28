import React from "react";

// Modale generica di conferma per operazioni sensibili
export default function ConfirmActionModal({ action, onClose }) {
  if (!action) return null;

  const colorClass =
    action.color === "blue"
      ? "bg-blue-600"
      : action.color === "red"
        ? "bg-red-600"
        : action.color === "emerald"
          ? "bg-emerald-600"
          : action.color === "amber"
            ? "bg-amber-500 text-slate-900"
            : "bg-purple-600";

  return (
    <div className="fixed inset-0 z-2000 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        onClick={onClose}
      />

      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-xs rounded-[3rem] p-8 text-center shadow-2xl overflow-hidden">
        <div className="text-5xl mb-4 relative">{action.icon}</div>

        <h3 className="text-white font-black text-xl uppercase tracking-tighter mb-2">
          {action.title}
        </h3>

        <p className="text-slate-400 text-xs leading-relaxed mb-8">
          {action.message}
        </p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={action.onConfirm}
            className={`w-full py-4 rounded-2xl font-black text-white uppercase text-[10px] tracking-[0.2em] shadow-lg ${colorClass}`}
          >
            Conferma Operazione
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full bg-white/5 py-4 rounded-2xl font-black text-slate-500 uppercase text-[10px] tracking-widest border border-white/5"
          >
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
}
