import React, { useState } from "react";

// Modale per visualizzare lo storico attività, chiuderne una aperta o crearne una nuova
export default function AttivitaModal({
  isOpen,
  onClose,
  onBackToAdmin,
  attivitaView,
  setAttivitaView,
  listaAttivita = [],
  attivitaForm,
  setAttivitaForm,
  onChiudiAttivita,
  onAvviaAttivita,
}) {
  const [showTipoMenu, setShowTipoMenu] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [calendarView, setCalendarView] = useState(new Date());

  if (!isOpen) return null;

  const closePickers = () => {
    setShowTipoMenu(false);
    setShowDatePicker(false);
    setShowTimePicker(false);
  };

  return (
    <div className="fixed inset-0 z-1000 flex items-start pt-16 justify-center p-4 animate-in fade-in duration-300 overflow-y-auto">
      <div
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl min-h-[120%]"
        onClick={() => {
          closePickers();
          onClose();
        }}
      />
      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-md rounded-[3rem] shadow-2xl my-auto flex flex-col overflow-hidden">
        <div className="p-8 border-b border-white/10 flex justify-between items-center bg-slate-900/50">
          <h2 className="text-white font-black uppercase tracking-[0.2em] text-sm">
            {attivitaView === "list" ? "Storico Attività" : "Nuova Attività"}
          </h2>
          {attivitaView === "list" ? (
            <button
              type="button"
              onClick={() => setAttivitaView("create")}
              className="bg-amber-500 text-slate-900 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-[0_0_15px_rgba(245,158,11,0.4)] active:scale-95 transition-all"
            >
              + Crea Nuova
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                closePickers();
                setAttivitaView("list");
              }}
              className="bg-white/10 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all"
            >
              Indietro
            </button>
          )}
        </div>

        <div className="p-8">
          {attivitaView === "list" && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-700 [&::-webkit-scrollbar-thumb]:rounded-full">
              {listaAttivita.length === 0 ? (
                <p className="text-center text-slate-500 font-bold text-xs uppercase tracking-widest py-10">
                  Nessuna attività registrata.
                </p>
              ) : (
                listaAttivita.map((att) => {
                  const isAperta = att.stato === "APERTA";
                  return (
                    <div
                      key={att.id}
                      className={`relative p-5 rounded-3xl border transition-all ${
                        isAperta
                          ? "bg-emerald-900/20 border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.1)]"
                          : "bg-slate-900/50 border-white/5 opacity-75"
                      }`}
                    >
                      <div
                        className={`absolute top-5 right-5 w-3 h-3 rounded-full ${
                          isAperta
                            ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)] animate-pulse"
                            : "bg-slate-600"
                        }`}
                      />

                      <div className="flex flex-col gap-1 mb-4 pr-6">
                        <span
                          className={`text-[10px] font-black uppercase tracking-widest ${
                            isAperta ? "text-emerald-400" : "text-slate-500"
                          }`}
                        >
                          {att.stato}
                        </span>
                        <span className="text-white font-black text-lg uppercase tracking-tight">
                          {att.tipo}
                        </span>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold text-slate-400 mt-1">
                          <span>
                            {att.data_attivita?.split("-").reverse().join("/")}
                          </span>
                          <span>{att.ora_attivita?.substring(0, 5)}</span>
                          <span className="text-slate-500 w-full mt-1">
                            {att.luogo || "Sede Centrale"}
                          </span>
                        </div>
                      </div>

                      {isAperta && (
                        <button
                          type="button"
                          onClick={() => onChiudiAttivita(att.id, att.tipo)}
                          className="w-full mt-2 bg-red-500/10 border border-red-500/30 text-red-400 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                          Chiudi Attività
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {attivitaView === "create" && (
            <div className="space-y-4 animate-in slide-in-from-right duration-300">
              <div className="relative">
                <label className="text-[10px] font-black text-amber-400 uppercase ml-2 mb-2 block">
                  Tipo di Attività
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowTipoMenu(!showTipoMenu);
                    setShowDatePicker(false);
                    setShowTimePicker(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 bg-slate-900 border ${
                    showTipoMenu
                      ? "border-amber-500 text-white shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                      : "border-white/10 text-slate-300 hover:bg-white/5 hover:border-amber-500/50"
                  } text-sm font-bold rounded-2xl px-5 py-4 transition-all relative z-200`}
                >
                  <span className="capitalize">
                    {attivitaForm.tipo.toLowerCase()}
                  </span>
                </button>

                {showTipoMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-150"
                      onClick={() => setShowTipoMenu(false)}
                    />
                    <div className="absolute top-full left-0 right-0 mt-2 bg-#0f172a border border-slate-700 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden z-200">
                      <div className="p-2 flex flex-col gap-1">
                        {[
                          { val: "DISTRIBUZIONE", label: "Distribuzione", icon: "📦" },
                          { val: "RIUNIONE", label: "Riunione", icon: "👥" },
                          { val: "EVENTO", label: "Evento Speciale", icon: "⭐" },
                          { val: "ALTRO", label: "Altro...", icon: "✏️" },
                        ].map((opt, idx) => (
                          <React.Fragment key={opt.val}>
                            <button
                              type="button"
                              onClick={() => {
                                setAttivitaForm({
                                  ...attivitaForm,
                                  tipo: opt.val,
                                });
                                setShowTipoMenu(false);
                              }}
                              className={`w-full text-left px-4 py-3 text-[12px] font-bold rounded-xl transition-colors flex items-center gap-3 ${
                                attivitaForm.tipo === opt.val
                                  ? "bg-amber-500/10 text-amber-400"
                                  : "text-slate-300 hover:bg-white/5 hover:text-white"
                              }`}
                            >
                              <span className="text-base">{opt.icon}</span>
                              {opt.label}
                            </button>
                            {idx === 2 && (
                              <div className="h-px w-full bg-white/5 my-1" />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div
                className={`overflow-hidden transition-all duration-300 ${
                  attivitaForm.tipo === "ALTRO"
                    ? "max-h-24 opacity-100"
                    : "max-h-0 opacity-0"
                }`}
              >
                <input
                  type="text"
                  placeholder="Specifica il tipo..."
                  value={attivitaForm.tipoCustom}
                  onChange={(e) =>
                    setAttivitaForm({
                      ...attivitaForm,
                      tipoCustom: e.target.value,
                    })
                  }
                  className="w-full bg-slate-900/50 border border-amber-500/50 rounded-2xl px-5 py-4 text-amber-400 outline-none focus:border-amber-400 transition-all font-bold text-sm"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-amber-400 uppercase ml-2 mb-2 block">
                  Luogo
                </label>
                <input
                  type="text"
                  placeholder="Es: Sede Centrale"
                  value={attivitaForm.luogo}
                  onChange={(e) =>
                    setAttivitaForm({
                      ...attivitaForm,
                      luogo: e.target.value,
                    })
                  }
                  className="w-full bg-slate-900/50 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-amber-500 transition-all font-bold text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 relative z-150">
                <div className="relative">
                  <label className="text-[10px] font-black text-amber-400 uppercase ml-2 mb-2 block">
                    Data
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDatePicker(!showDatePicker);
                      setShowTimePicker(false);
                      setShowTipoMenu(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 bg-slate-900 border border-white/10 text-slate-300 rounded-2xl px-5 py-4 font-bold text-sm"
                  >
                    <span>
                      {attivitaForm.data.split("-").reverse().join("/")}
                    </span>
                  </button>

                  {showDatePicker && (
                    <>
                      <div
                        className="fixed inset-0 z-150"
                        onClick={() => setShowDatePicker(false)}
                      />
                      <div className="absolute top-full left-0 mt-2 p-4 w-260px bg-#0f172a border border-slate-700 rounded-3xl shadow-2xl z-200">
                        <div className="flex justify-between items-center mb-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setCalendarView(
                                new Date(
                                  calendarView.getFullYear(),
                                  calendarView.getMonth() - 1,
                                  1,
                                ),
                              );
                            }}
                            className="text-slate-400 hover:text-white p-1.5 bg-white/5 rounded-lg"
                          >
                            &lt;
                          </button>
                          <span className="text-white font-black text-[10px] uppercase tracking-widest">
                            {calendarView.toLocaleString("it-IT", {
                              month: "long",
                              year: "numeric",
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setCalendarView(
                                new Date(
                                  calendarView.getFullYear(),
                                  calendarView.getMonth() + 1,
                                  1,
                                ),
                              );
                            }}
                            className="text-slate-400 hover:text-white p-1.5 bg-white/5 rounded-lg"
                          >
                            &gt;
                          </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center">
                          {(() => {
                            const year = calendarView.getFullYear();
                            const month = calendarView.getMonth();
                            const daysInMonth = new Date(
                              year,
                              month + 1,
                              0,
                            ).getDate();
                            const firstDay = new Date(year, month, 1).getDay();
                            const startDay = firstDay === 0 ? 6 : firstDay - 1;
                            const days = Array(startDay)
                              .fill(null)
                              .concat(
                                Array.from(
                                  { length: daysInMonth },
                                  (_, i) => i + 1,
                                ),
                              );
                            return days.map((d, i) => {
                              if (!d) return <div key={`empty-${i}`} />;
                              const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                              const isSelected = attivitaForm.data === dateStr;
                              return (
                                <button
                                  type="button"
                                  key={i}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setAttivitaForm({
                                      ...attivitaForm,
                                      data: dateStr,
                                    });
                                    setShowDatePicker(false);
                                  }}
                                  className={`w-7 h-7 rounded-full text-[10px] font-black flex items-center justify-center mx-auto ${
                                    isSelected
                                      ? "bg-amber-500 text-slate-900"
                                      : "text-slate-300 hover:bg-white/10"
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="relative">
                  <label className="text-[10px] font-black text-amber-400 uppercase ml-2 mb-2 block">
                    Ora
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTimePicker(!showTimePicker);
                      setShowDatePicker(false);
                      setShowTipoMenu(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 bg-slate-900 border border-white/10 text-slate-300 rounded-2xl px-5 py-4 font-bold text-sm"
                  >
                    <span>{attivitaForm.ora}</span>
                  </button>

                  {showTimePicker && (
                    <>
                      <div
                        className="fixed inset-0 z-150"
                        onClick={() => setShowTimePicker(false)}
                      />
                      <div className="absolute top-full right-0 mt-2 p-4 w-220px bg-#0f172a border border-slate-700 rounded-3xl shadow-2xl z-200 flex gap-3">
                        <div className="flex-1 h-48 overflow-y-auto pr-1">
                          {Array.from({ length: 24 }, (_, i) =>
                            String(i).padStart(2, "0"),
                          ).map((h) => (
                            <button
                              type="button"
                              key={`h-${h}`}
                              onClick={(e) => {
                                e.preventDefault();
                                setAttivitaForm({
                                  ...attivitaForm,
                                  ora: `${h}:${attivitaForm.ora.split(":")[1] || "00"}`,
                                });
                              }}
                              className="w-full py-2 mb-1 rounded-xl text-[12px] font-black text-slate-300 hover:bg-white/10"
                            >
                              {h}
                            </button>
                          ))}
                        </div>
                        <div className="flex-1 h-48 overflow-y-auto pr-1">
                          {Array.from({ length: 60 }, (_, i) =>
                            String(i).padStart(2, "0"),
                          ).map((m) => (
                            <button
                              type="button"
                              key={`m-${m}`}
                              onClick={(e) => {
                                e.preventDefault();
                                setAttivitaForm({
                                  ...attivitaForm,
                                  ora: `${attivitaForm.ora.split(":")[0] || "12"}:${m}`,
                                });
                                setShowTimePicker(false);
                              }}
                              className="w-full py-2 mb-1 rounded-xl text-[12px] font-black text-slate-300 hover:bg-white/10"
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <label className="text-[10px] font-black text-amber-400 uppercase ml-2 mb-2 block">
                  Note (Opzionale)
                </label>
                <textarea
                  rows="2"
                  placeholder="Aggiungi una descrizione o nota..."
                  value={attivitaForm.note}
                  onChange={(e) =>
                    setAttivitaForm({
                      ...attivitaForm,
                      note: e.target.value,
                    })
                  }
                  className="w-full bg-slate-900/50 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-amber-500 text-sm"
                />
              </div>

              <button
                type="button"
                onClick={onAvviaAttivita}
                disabled={
                  attivitaForm.tipo === "ALTRO" &&
                  !attivitaForm.tipoCustom.trim()
                }
                className="w-full bg-amber-500 disabled:opacity-50 py-4 mt-6 rounded-2xl font-black text-slate-900 uppercase text-[10px] tracking-widest active:scale-95 transition-all"
              >
                Avvia Attività
              </button>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-white/5 bg-slate-900/30">
          <button
            type="button"
            onClick={() => {
              closePickers();
              onBackToAdmin();
            }}
            className="w-full bg-white/5 py-4 rounded-2xl font-black text-slate-500 uppercase text-[10px] tracking-widest border border-white/5"
          >
            Torna al Pannello
          </button>
        </div>
      </div>
    </div>
  );
}
