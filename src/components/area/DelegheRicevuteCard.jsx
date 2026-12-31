import React from "react";

// Mostra le richieste di delega IN_ATTESA ricevute dal socio
export default function DelegheRicevuteCard({
  delegheRicevute,
  delegaLoading,
  onAccetta,
  onRifiuta,
  maxDelegheRicevute,
}) {
  return (
    <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xs font-black uppercase tracking-widest text-amber-400">
          Deleghe Ricevute
        </h2>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          {delegheRicevute.length} in attesa
          {Number.isFinite(Number(maxDelegheRicevute))
            ? ` / max ${Number(maxDelegheRicevute)}`
            : ""}
        </span>
      </div>

      {delegheRicevute.length === 0 ? (
        <p className="text-slate-500 text-xs text-center py-4">
          Nessuna richiesta di delega in attesa.
        </p>
      ) : (
        <div className="space-y-3">
          {delegheRicevute.map((d) => (
            <div
              key={d.id}
              className="bg-white/5 border border-amber-500/30 rounded-2xl p-4 space-y-3"
            >
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Delegante
                  </p>
                  <p className="text-white font-black uppercase text-sm mt-0.5">
                    {d.delegante?.nome} {d.delegante?.cognome}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-black uppercase tracking-widest">
                  {d.stato}
                </span>
              </div>
              {d.data_delega && (
                <p className="text-slate-400 text-xs">
                  Data attività:{" "}
                  {d.data_delega.split("-").reverse().join("/")}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={delegaLoading}
                  onClick={() => onAccetta(d.id)}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-widest transition-all"
                >
                  Accetta
                </button>
                <button
                  type="button"
                  disabled={delegaLoading}
                  onClick={() => onRifiuta(d.id)}
                  className="py-2.5 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 text-xs font-black uppercase tracking-widest hover:bg-red-600/30 transition-all"
                >
                  Rifiuta
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
