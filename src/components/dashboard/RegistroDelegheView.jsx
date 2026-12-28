import React from "react";

// Mostra il registro delle deleghe con filtro per stato e revoca lato staff/admin
export default function RegistroDelegheView({
  delegheList = [],
  delegheLoading = false,
  delegaStatoFilter = "ATTIVA",
  onChangeFilter,
  onRevocaDelega,
}) {
  const delegheFiltrate = delegheList.filter((d) => {
    if (delegaStatoFilter !== "TUTTI" && d.stato !== delegaStatoFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-black uppercase tracking-widest text-white">
            Registro Deleghe Distribuzione
          </h2>
          {/* Contatore delle deleghe attualmente ATTIVE */}
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-widest">
            {delegheList.filter((d) => d.stato === "ATTIVA").length}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={delegaStatoFilter}
            onChange={(e) => onChangeFilter(e.target.value)}
            className="bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-blue-500"
          >
            <option value="ATTIVA">ATTIVA</option>
            <option value="TUTTI">Tutti gli stati</option>
            <option value="USATA">USATA</option>
            <option value="REVOCATA">REVOCATA</option>
            <option value="SCADUTA">SCADUTA</option>
          </select>
        </div>
      </div>

      {delegheLoading ? (
        <p className="text-xs text-slate-400 text-center py-8">
          Caricamento deleghe...
        </p>
      ) : (
        <div className="space-y-2.5">
          {delegheFiltrate.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs"
            >
              <div className="space-y-0.5">
                <p className="text-white font-black uppercase">
                  {d.delegante?.nome} {d.delegante?.cognome}
                  <span className="text-slate-400 font-semibold mx-2">→</span>
                  <span className="text-blue-400">
                    {d.delegato?.nome} {d.delegato?.cognome}
                  </span>
                </p>
                <p className="text-[11px] text-slate-400">
                  Data delega:{" "}
                  {d.data_delega
                    ? d.data_delega.split("-").reverse().join("/")
                    : "Qualsiasi"}
                  {" · "}
                  Creata: {new Date(d.created_at).toLocaleString("it-IT")}
                  {d.usata_at
                    ? ` · Usata: ${new Date(d.usata_at).toLocaleString("it-IT")}`
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                    d.stato === "ATTIVA"
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : d.stato === "USATA"
                        ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                        : "bg-slate-500/15 text-slate-300 border-white/10"
                  }`}
                >
                  {d.stato}
                </span>
                {d.stato === "ATTIVA" && (
                  <button
                    type="button"
                    onClick={() => onRevocaDelega(d.id)}
                    className="px-3 py-1.5 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 text-[10px] font-black uppercase tracking-widest hover:bg-red-600/30"
                  >
                    Revoca
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
