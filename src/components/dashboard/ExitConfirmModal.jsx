import React from "react";

// Modale di conferma uscita dall'applicazione
export default function ExitConfirmModal({ isOpen, onClose, onConfirmLogout }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-1000 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
        onClick={onClose}
      />
      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-sm rounded-[3rem] p-10 text-center shadow-2xl">
        <h2 className="text-white font-black text-2xl uppercase mb-2 leading-none">
          Vuoi uscire?
        </h2>
        <div className="flex flex-col gap-3 mt-8">
          <button
            type="button"
            onClick={onConfirmLogout}
            className="w-full bg-red-600 py-4 rounded-2xl font-black text-white uppercase tracking-widest"
          >
            Sì, Esci
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-white/5 py-4 rounded-2xl font-black text-slate-300 uppercase border border-white/10"
          >
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
}
