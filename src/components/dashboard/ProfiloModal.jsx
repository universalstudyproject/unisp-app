import React from "react";
import TesseraQrCard from "@/components/area/TesseraQrCard";

// Modale profilo personale rapido per l'operatore/socio loggato
export default function ProfiloModal({ isOpen, user, onClose }) {
  if (!isOpen || !user) return null;

  const righeProfilo = [
    ["Nome", user.nome],
    ["Cognome", user.cognome],
    ["Email", user.email],
    ["Telefono", user.telefono],
    ["Codice Fiscale", user.codice_fiscale],
    ["Ruolo", user.tipologia_socio],
    ["Stato", user.stato],
  ];

  return (
    <div className="fixed inset-0 z-2500 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-slate-950/85 backdrop-blur-md"
        onClick={onClose}
      />
      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-md rounded-[2.5rem] p-6 space-y-3 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h2 className="text-white font-black uppercase text-sm tracking-widest">
            Il Mio Profilo
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white text-2xl leading-none"
          >
            &times;
          </button>
        </div>

        {/* Tessera QR mostrata all'inizio del profilo */}
        <TesseraQrCard profile={user} />

        {righeProfilo.map(([label, val]) => (
          <div
            key={label}
            className="flex justify-between bg-white/5 px-4 py-3 rounded-2xl text-xs border border-white/5"
          >
            <span className="text-slate-400 uppercase font-bold text-[10px]">
              {label}
            </span>
            <span className="text-white font-semibold">{val || "-"}</span>
          </div>
        ))}
        <button
          type="button"
          onClick={onClose}
          className="w-full bg-blue-600 py-3.5 rounded-2xl font-black text-white uppercase text-[10px] tracking-widest mt-2"
        >
          Chiudi
        </button>
      </div>
    </div>
  );
}
