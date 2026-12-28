import React from "react";

// Modale di avviso rapido per errori o campi mancanti
export default function AlertModal({ alert, onClose }) {
  if (!alert) return null;

  return (
    <div className="fixed inset-0 z-3000 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
        onClick={onClose}
      />
      <div className="relative glass bg-slate-900 border border-red-500/50 w-full max-w-sm rounded-[3rem] p-8 text-center shadow-2xl">
        <div className="text-6xl mb-4">{alert.icon}</div>
        <h2 className="text-white font-black text-xl mb-3">{alert.title}</h2>
        <p className="text-slate-400 text-sm mb-8">{alert.message}</p>
        <button
          type="button"
          onClick={onClose}
          className="w-full bg-blue-600 py-4 rounded-2xl font-black text-white uppercase tracking-widest"
        >
          Ho capito
        </button>
      </div>
    </div>
  );
}
