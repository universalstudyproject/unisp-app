import React from "react";

// Mostra lo storico delle partecipazioni registrate del socio
export default function StoricoPartecipazioniCard({
  partecipazioni = [],
  assenzeAvviso,
  assenzeSospensione,
}) {
  const hasAvviso = Number.isFinite(Number(assenzeAvviso));
  const hasSospensione = Number.isFinite(Number(assenzeSospensione));

  return (
    <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-black uppercase tracking-widest text-slate-300">
          Storico Partecipazioni
        </h2>
        {(hasAvviso || hasSospensione) && (
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {hasAvviso ? `Avviso: ${Number(assenzeAvviso)}` : ""}
            {hasAvviso && hasSospensione ? " · " : ""}
            {hasSospensione ? `Sospensione: ${Number(assenzeSospensione)}` : ""}
          </span>
        )}
      </div>

      {partecipazioni.length === 0 ? (
        <p className="text-slate-500 text-xs text-center py-6">
          Nessuna partecipazione registrata al momento.
        </p>
      ) : (
        <div className="space-y-2.5">
          {partecipazioni.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between bg-white/5 border border-white/5 rounded-2xl px-4 py-3 text-xs"
            >
              <div>
                <p className="text-white font-bold uppercase">
                  {p.attivita?.tipo || "ATTIVITÀ"}
                </p>
                <p className="text-slate-400 text-[11px]">
                  {p.attivita?.data_attivita
                    ? p.attivita.data_attivita.split("-").reverse().join("/")
                    : p.checked_in_at
                      ? new Date(p.checked_in_at).toLocaleDateString("it-IT")
                      : "-"}
                  {p.attivita?.luogo ? ` · ${p.attivita.luogo}` : ""}
                </p>
              </div>
              <span className="text-blue-400 font-black">
                {p.numero_giornaliero
                  ? `N° ${p.numero_giornaliero}`
                  : p.stato || "REGISTRATO"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
