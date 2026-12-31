import React from "react";

// Gestisce la creazione di una nuova delega e la visualizzazione/revoca di quella in corso
export default function GestioneDelegaCard({
  delegazioneCorrente,
  attivitaCorrente,
  sociAttivi = [],
  selectedDelegato,
  onSelectDelegato,
  delegaError,
  delegaSuccess,
  delegaLoading,
  onCreaDelega,
  onRevocaDelega,
  maxDeleghePerAnno,
}) {
  const hasAnnualLimit = Number.isFinite(Number(maxDeleghePerAnno));

  return (
    <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xs font-black uppercase tracking-widest text-blue-400">
          Gestione Delega Ritiro
        </h2>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Socio Assente
        </span>
      </div>

      {delegaError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-2xl text-xs font-bold text-center">
          {delegaError}
        </div>
      )}

      {delegaSuccess && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-3 rounded-2xl text-xs font-bold text-center">
          {delegaSuccess}
        </div>
      )}

      {delegazioneCorrente ? (
        <div className="bg-white/5 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Delegato Assegnato
              </p>
              <p className="text-white font-black uppercase text-sm mt-0.5">
                {delegazioneCorrente.delegato?.nome}{" "}
                {delegazioneCorrente.delegato?.cognome}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-widest">
              {delegazioneCorrente.stato}
            </span>
          </div>
          {delegazioneCorrente.data_delega && (
            <p className="text-slate-400 text-xs">
              Data attività:{" "}
              {delegazioneCorrente.data_delega.split("-").reverse().join("/")}
            </p>
          )}
          <button
            type="button"
            disabled={delegaLoading}
            onClick={() => onRevocaDelega(delegazioneCorrente.id)}
            className="w-full mt-2 py-2.5 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 text-xs font-black uppercase tracking-widest hover:bg-red-600/30 transition-all"
          >
            {delegaLoading ? "Elaborazione..." : "Revoca Delega"}
          </button>
        </div>
      ) : (
        <form onSubmit={onCreaDelega} className="space-y-4">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
              Seleziona Socio ATTIVO Delegato
            </label>
            <select
              value={selectedDelegato}
              onChange={(e) => onSelectDelegato(e.target.value)}
              className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-white text-xs font-bold outline-none focus:border-blue-500"
            >
              <option value="">-- Seleziona socio delegato --</option>
              {sociAttivi.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} {s.cognome} ({s.tipologia_socio})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-slate-300">
            {attivitaCorrente ? (
              <>
                Attività in corso: <strong>{attivitaCorrente.tipo}</strong> —
                Data:{" "}
                <strong>
                  {attivitaCorrente.data_attivita
                    .split("-")
                    .reverse()
                    .join("/")}
                </strong>
              </>
            ) : (
              "Nessuna attività APERTA al momento: la delega verrà salvata senza data specifica."
            )}
          </div>

          {hasAnnualLimit && (
            <p className="text-[11px] text-slate-400 text-center">
              Limite annuale: fino a{" "}
              <strong>{Number(maxDeleghePerAnno)}</strong> deleghe per anno.
            </p>
          )}

          <button
            type="submit"
            disabled={delegaLoading}
            className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-600/30 transition-all active:scale-95"
          >
            {delegaLoading ? "Creazione in corso..." : "Crea Delega"}
          </button>
        </form>
      )}
    </div>
  );
}
