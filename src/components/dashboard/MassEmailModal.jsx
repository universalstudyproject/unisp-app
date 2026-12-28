import React from "react";

// Modale per l'invio di comunicazioni email massive o singole con allegati
export default function MassEmailModal({
  isOpen,
  onClose,
  onBackToAdmin,
  singleEmailTarget,
  targetCount = 0,
  filters,
  setFilters,
  emailForm,
  setEmailForm,
  selectedFiles = [],
  onFileChange,
  onRemoveFile,
  onSend,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-2000 flex items-start pt-28 justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
        onClick={() => {
          onClose();
          if (!singleEmailTarget) onBackToAdmin();
        }}
      />

      <div className="relative glass bg-[#1e293b] border border-white/10 w-full max-w-lg rounded-[3rem] p-8 shadow-2xl overflow-y-auto max-h-[80vh]">
        <div className="text-center mb-6">
          <h2 className="text-white font-black text-xl uppercase tracking-tighter">
            Nuova Comunicazione
          </h2>
          <p className="text-blue-400 text-[10px] font-bold uppercase mt-1">
            {singleEmailTarget
              ? `Destinatario: ${singleEmailTarget.nome} ${singleEmailTarget.cognome}`
              : `Target: ${targetCount} Membri Selezionati`}
          </p>
        </div>

        {!singleEmailTarget && (
          <div className="space-y-4 mb-6">
            <div>
              <label className="text-[9px] font-black text-slate-500 uppercase ml-2 mb-1 block">
                Filtra per Stato
              </label>
              <div className="flex flex-nowrap w-full gap-1.5">
                {["ATTIVO", "INATTIVO", "SOSPESO", "ESCLUSO"].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() =>
                      setFilters({
                        ...filters,
                        stati: filters.stati.includes(s)
                          ? filters.stati.filter((i) => i !== s)
                          : [...filters.stati, s],
                      })
                    }
                    className={`flex-1 px-1 py-1.5 rounded-xl text-[8px] font-black border truncate ${
                      filters.stati.includes(s)
                        ? "bg-blue-600 border-blue-500 text-white"
                        : "bg-white/5 border-white/10 text-slate-400"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[9px] font-black text-slate-500 uppercase ml-2 mb-1 block">
                Filtra per Ruolo
              </label>
              <div className="flex flex-nowrap w-full gap-1.5">
                {["PASSIVO", "VOLONTARIO", "STAFF", "ADMIN"].map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() =>
                      setFilters({
                        ...filters,
                        ruoli: filters.ruoli.includes(r)
                          ? filters.ruoli.filter((i) => i !== r)
                          : [...filters.ruoli, r],
                      })
                    }
                    className={`flex-1 px-1 py-1.5 rounded-xl text-[8px] font-black border truncate ${
                      filters.ruoli.includes(r)
                        ? "bg-emerald-600 border-emerald-500 text-white"
                        : "bg-white/5 border-white/10 text-slate-400"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-5">
          <div>
            <label className="text-[10px] font-black text-blue-400 uppercase ml-2 mb-2 block">
              Oggetto della Email
            </label>
            <input
              type="text"
              placeholder="Inserisci l'oggetto..."
              className="w-full bg-slate-900/50 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-blue-500 font-bold"
              value={emailForm.subject}
              onChange={(e) =>
                setEmailForm({ ...emailForm, subject: e.target.value })
              }
            />
          </div>

          <div>
            <label className="text-[10px] font-black text-blue-400 uppercase ml-2 mb-2 block">
              Messaggio
            </label>
            <textarea
              rows="5"
              placeholder="Ti scriviamo per..."
              className="w-full bg-slate-900/50 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-blue-500 text-sm leading-relaxed"
              value={emailForm.message}
              onChange={(e) =>
                setEmailForm({ ...emailForm, message: e.target.value })
              }
            />
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black text-blue-400 uppercase ml-2 block">
              Allega Documenti
            </label>

            <div className="relative">
              <input
                type="file"
                id="fileUpload"
                className="hidden"
                multiple
                onChange={onFileChange}
              />

              <label
                htmlFor="fileUpload"
                className="w-full flex items-center justify-center gap-3 p-4 rounded-2xl border-2 border-dashed cursor-pointer border-white/10 bg-white/5 hover:border-blue-500/50"
              >
                <span className="text-[10px] font-black uppercase text-slate-400">
                  Aggiungi File
                </span>
              </label>

              {selectedFiles.length > 0 && (
                <div className="mt-4 space-y-2 max-h-32 overflow-y-auto pr-1">
                  {selectedFiles.map((file, index) => (
                    <div
                      key={`${file.name}-${index}`}
                      className="flex items-center justify-between bg-slate-800/50 p-3 rounded-xl border border-white/5"
                    >
                      <div className="flex flex-col text-left truncate">
                        <span className="text-[10px] font-black uppercase truncate text-emerald-400">
                          {file.name}
                        </span>
                        <span className="text-[8px] text-slate-500 uppercase tracking-widest">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          onRemoveFile(index);
                        }}
                        className="w-6 h-6 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center font-bold shrink-0"
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                if (!singleEmailTarget) onBackToAdmin();
              }}
              className="bg-white/5 py-4 rounded-2xl font-black text-slate-500 uppercase text-[10px] tracking-widest border border-white/5"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={onSend}
              className="bg-blue-600 py-4 rounded-2xl font-black text-white uppercase text-[10px] tracking-widest"
            >
              Invia
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
