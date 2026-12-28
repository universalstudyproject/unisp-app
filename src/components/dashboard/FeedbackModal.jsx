import React from "react";

// Modale di feedback per caricamento, successo o errore
export default function FeedbackModal({ feedback, onClose }) {
  if (!feedback) return null;

  return (
    <div className="fixed inset-0 z-3000 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-2xl"
        onClick={() => feedback.type !== "loading" && onClose()}
      />

      <div
        className={`relative ${feedback.bgColor || "bg-slate-900"} w-full max-w-sm rounded-[3.5rem] p-10 shadow-2xl border border-white/30 text-center`}
      >
        <div className="text-7xl mb-6 flex justify-center">
          {feedback.type === "loading" ? (
            <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin" />
          ) : (
            feedback.icon
          )}
        </div>

        <h3 className="text-white text-xs font-black uppercase mb-4 opacity-70">
          {feedback.name}
        </h3>

        <p className="text-white text-2xl font-black uppercase tracking-tighter mb-2 leading-none">
          {feedback.message}
        </p>

        {feedback.type !== "loading" ? (
          <button
            type="button"
            onClick={onClose}
            className="mt-12 bg-white text-slate-900 px-10 py-4 rounded-full text-[11px] font-black uppercase shadow-xl"
          >
            Continua
          </button>
        ) : (
          <p className="mt-8 text-white/50 text-[9px] uppercase font-bold tracking-[0.2em] animate-pulse">
            Attendere, non chiudere...
          </p>
        )}
      </div>
    </div>
  );
}
