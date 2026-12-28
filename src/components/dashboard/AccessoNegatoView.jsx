import React from "react";

// Schermata di blocco per soci volontari o passivi con stato diverso da ATTIVO
export default function AccessoNegatoView({ stato, onLogout }) {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 animate-in fade-in duration-700">
      <div className="glass p-8 rounded-[3rem] border border-red-500/20 bg-slate-900/80 max-w-md w-full text-center shadow-2xl space-y-6 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-red-500/20 blur-[50px] rounded-full pointer-events-none" />
        <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
          <svg
            className="w-10 h-10 text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
            />
          </svg>
        </div>
        <h1 className="text-white text-2xl font-black uppercase tracking-widest">
          Accesso Negato
        </h1>
        <p className="text-slate-400 text-sm leading-relaxed">
          Non puoi accedere all&apos;applicazione perché il tuo stato attuale è:
        </p>
        <div className="inline-block px-6 py-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-500 font-black uppercase tracking-widest text-xl shadow-[0_0_15px_rgba(239,68,68,0.2)]">
          {stato || "Sconosciuto"}
        </div>
        <p className="text-slate-500 text-xs mt-4">
          Contatta lo staff per maggiori informazioni e per regolarizzare la tua
          posizione.
        </p>
        <button
          type="button"
          onClick={onLogout}
          className="mt-8 w-full py-4 rounded-2xl bg-white/5 border border-white/10 text-white font-bold uppercase text-xs tracking-widest hover:bg-white/10 transition-colors active:scale-95"
        >
          Torna al Login (Esci)
        </button>
      </div>
    </div>
  );
}
