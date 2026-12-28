import React from "react";

// Modale dettagli e modifica rapida di un singolo socio
export default function MembroDetailModal({
  membre,
  isAdmin = false,
  onClose,
  onUpdateField,
  onRequestConfirm,
  onOpenSingleEmail,
  onGenerateSingleCard,
}) {
  if (!membre) return null;

  const campiNascosti = [
    "id",
    "password",
    "created_at",
    "nome",
    "cognome",
    "auth_scan_active",
    "auth_scan_expires_at",
    "mail_sent",
  ];

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-400 flex items-start pt-25 justify-center p-4">
      <div className="glass w-full max-w-md rounded-[2.5rem] border border-white/10 flex flex-col overflow-hidden max-h-[85vh]">
        <div className="p-6 bg-[#1e293b] border-b border-white/10 flex justify-between items-center">
          <h2 className="text-xl uppercase flex gap-2 flex-wrap justify-center">
            <span className="text-blue-500 font-light">{membre.nome}</span>
            <span className="text-white font-black">{membre.cognome}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-white text-2xl"
          >
            &times;
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-3">
          {Object.entries(membre).map(([k, v]) => {
            if (campiNascosti.includes(k)) return null;

            const isLink = typeof v === "string" && v.startsWith("http");
            const isEditableByAdmin =
              isAdmin &&
              ["email", "telefono", "matricola", "nome_corso"].includes(k);

            return (
              <div
                key={k}
                className="bg-white/5 p-4 rounded-2xl border border-white/5"
              >
                <div className="flex justify-between items-center mb-1">
                  <p className="text-[9px] uppercase text-blue-400 font-black">
                    {k.replace(/_/g, " ")}
                  </p>
                  {isEditableByAdmin && (
                    <span className="text-[7px] text-slate-500 uppercase font-bold tracking-widest">
                      Modificabile
                    </span>
                  )}
                </div>

                {k === "tipologia_socio" ? (
                  <select
                    value={v || ""}
                    onChange={(e) => onUpdateField(membre.id, k, e.target.value)}
                    className="w-full bg-slate-800 text-white text-sm font-bold p-2 rounded-lg outline-none border border-white/10"
                  >
                    {["PASSIVO", "VOLONTARIO", "ADMIN", "STAFF"].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : k === "stato" ? (
                  <select
                    value={v || ""}
                    onChange={(e) => onUpdateField(membre.id, k, e.target.value)}
                    className="w-full bg-slate-800 text-white text-sm font-bold p-2 rounded-lg outline-none border border-white/10"
                  >
                    {["ATTIVO", "INATTIVO", "SOSPESO", "ESCLUSO"].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : isEditableByAdmin ? (
                  <input
                    type="text"
                    defaultValue={v || ""}
                    onBlur={(e) => {
                      if (e.target.value !== (v || "")) {
                        onUpdateField(membre.id, k, e.target.value);
                      }
                    }}
                    placeholder={`Inserisci ${k.replace(/_/g, " ")}`}
                    className="w-full bg-slate-800 text-white text-sm font-bold p-2 rounded-lg outline-none border border-white/10 focus:border-blue-500 transition-colors"
                  />
                ) : isLink ? (
                  <a
                    href={v}
                    target="_blank"
                    rel="noreferrer"
                    className="text-green-500 text-sm font-medium break-all"
                  >
                    Vedi Documento
                  </a>
                ) : k === "telefono" && v ? (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestConfirm({
                        title: "Chiamata Rapida",
                        message: `Vuoi avviare una telefonata verso ${membre.nome} ${membre.cognome}?`,
                        color: "blue",
                        onConfirm: () => {
                          window.location.href = `tel:${v}`;
                          onRequestConfirm(null);
                        },
                      })
                    }
                    className="text-blue-400 text-sm font-bold"
                  >
                    {v}
                  </button>
                ) : k === "email" && v ? (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestConfirm({
                        title: "Invia Email",
                        message: `Aprire il client di posta per scrivere a ${v}?`,
                        color: "blue",
                        onConfirm: () => {
                          onRequestConfirm(null);
                          onOpenSingleEmail(membre);
                        },
                      })
                    }
                    className="text-blue-400 text-sm font-bold break-all text-left"
                  >
                    {v}
                  </button>
                ) : (
                  <p className="text-slate-100 text-sm font-medium">
                    {String(v || "-")}
                  </p>
                )}
              </div>
            );
          })}

          {/* Azioni tessera singola */}
          <div className="mt-6">
            {membre.stato === "ATTIVO" && (
              <button
                type="button"
                onClick={() =>
                  onRequestConfirm({
                    title: "Genera e Invia",
                    message: `Vuoi generare la tessera per ${membre.nome} e inviarla subito via email?`,
                    color: "purple",
                    onConfirm: () => {
                      onGenerateSingleCard(membre);
                      onRequestConfirm(null);
                    },
                  })
                }
                className="w-full bg-purple-600/10 border border-purple-500/30 py-4 rounded-2xl font-black text-purple-400 uppercase text-[10px] tracking-widest"
              >
                Genera e Invia Tessera
              </button>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-white/5">
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-blue-600 py-4 rounded-2xl font-bold text-white uppercase"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
