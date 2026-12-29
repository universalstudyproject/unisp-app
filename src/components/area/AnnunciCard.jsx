import React, { useState } from "react";

const BADGE_VISIBILITA = {
  TUTTI: "bg-blue-500/10 text-blue-300 border-blue-500/30",
  VOLONTARI: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  STAFF: "bg-purple-500/10 text-purple-300 border-purple-500/30",
  ADMIN: "bg-amber-500/10 text-amber-300 border-amber-500/30",
};

// Formatta la data di pubblicazione in formato italiano
function formatDataAnnuncio(isoString) {
  if (!isoString) return "";
  try {
    return new Date(isoString).toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

// Componente per visualizzare e gestire gli annunci interni UNISP
export default function AnnunciCard({
  annunci = [],
  loading = false,
  saving = false,
  error = "",
  success = "",
  canManage = false,
  onCrea,
  onModifica,
  onElimina,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [titolo, setTitolo] = useState("");
  const [corpo, setCorpo] = useState("");
  const [visibilita, setVisibilita] = useState("TUTTI");

  const annuncioInEvidenza = annunci.length > 0 ? annunci[0] : null;
  const altriAnnunci = annunci.length > 1 ? annunci.slice(1) : [];

  const resetForm = () => {
    setEditingId(null);
    setTitolo("");
    setCorpo("");
    setVisibilita("TUTTI");
    setFormOpen(false);
  };

  const handleOpenEdit = (annuncio) => {
    setEditingId(annuncio.id);
    setTitolo(annuncio.titolo || "");
    setCorpo(annuncio.corpo || "");
    setVisibilita(annuncio.visibilita || "TUTTI");
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = editingId
      ? await onModifica(editingId, { titolo, corpo, visibilita })
      : await onCrea({ titolo, corpo, visibilita });

    if (ok) {
      resetForm();
    }
  };

  const getAutoreLabel = (annuncio) => {
    if (!annuncio?.autore) return "Staff UNISP";
    return (
      `${annuncio.autore.nome || ""} ${annuncio.autore.cognome || ""}`.trim() ||
      "Staff UNISP"
    );
  };

  return (
    <div className="glass rounded-3xl border border-white/10 p-5 bg-slate-900/50 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-black uppercase tracking-widest text-white">
            Bacheca Annunci
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Avvisi filtrati in base al tuo ruolo
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              if (formOpen && !editingId) {
                resetForm();
              } else {
                setEditingId(null);
                setTitolo("");
                setCorpo("");
                setVisibilita("TUTTI");
                setFormOpen(true);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest transition"
          >
            {formOpen && !editingId ? "Chiudi" : "+ Nuovo"}
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-2xl text-xs font-bold">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded-2xl text-xs font-bold">
          {success}
        </div>
      )}

      {/* Form di creazione/modifica riservato ad ADMIN e STAFF */}
      {canManage && formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 bg-slate-950/60 border border-white/10 rounded-2xl p-4"
        >
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-400">
            {editingId ? "Modifica annuncio" : "Nuovo annuncio"}
          </p>

          <input
            type="text"
            value={titolo}
            onChange={(e) => setTitolo(e.target.value)}
            placeholder="Titolo dell'annuncio"
            className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />

          <textarea
            rows={3}
            value={corpo}
            onChange={(e) => setCorpo(e.target.value)}
            placeholder="Scrivi il messaggio..."
            className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <select
              value={visibilita}
              onChange={(e) => setVisibilita(e.target.value)}
              className="rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            >
              <option value="TUTTI">Visibile a: TUTTI</option>
              <option value="VOLONTARI">Visibile a: VOLONTARI</option>
              <option value="STAFF">Visibile a: STAFF</option>
              <option value="ADMIN">Visibile a: ADMIN</option>
            </select>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-black uppercase tracking-widest"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-widest"
              >
                {saving ? "Salvataggio..." : editingId ? "Salva" : "Pubblica"}
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-slate-400">Caricamento annunci...</p>
      ) : !annuncioInEvidenza ? (
        <p className="text-xs text-slate-400">Nessun annuncio presente.</p>
      ) : (
        <div className="space-y-3">
          {/* Annuncio più recente messo in evidenza come banner */}
          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                Ultimo avviso
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                  BADGE_VISIBILITA[annuncioInEvidenza.visibilita] ||
                  BADGE_VISIBILITA.TUTTI
                }`}
              >
                {annuncioInEvidenza.visibilita}
              </span>
            </div>

            <h4 className="text-sm font-black text-white">
              {annuncioInEvidenza.titolo}
            </h4>
            <p className="text-xs text-slate-200 whitespace-pre-line">
              {annuncioInEvidenza.corpo}
            </p>

            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <span className="text-[10px] text-slate-300">
                Da <strong>{getAutoreLabel(annuncioInEvidenza)}</strong> ·{" "}
                {formatDataAnnuncio(annuncioInEvidenza.created_at)}
              </span>

              {canManage && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(annuncioInEvidenza)}
                    className="text-[10px] font-black uppercase tracking-widest text-blue-300 hover:text-white"
                  >
                    Modifica
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onElimina(annuncioInEvidenza.id)}
                    className="text-[10px] font-black uppercase tracking-widest text-red-400 hover:text-red-300"
                  >
                    Elimina
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Altri annunci precedenti */}
          {altriAnnunci.length > 0 && (
            <div className="space-y-2">
              {altriAnnunci.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-black text-white">
                      {item.titolo}
                    </h4>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                        BADGE_VISIBILITA[item.visibilita] ||
                        BADGE_VISIBILITA.TUTTI
                      }`}
                    >
                      {item.visibilita}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 whitespace-pre-line">
                    {item.corpo}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <span className="text-[10px] text-slate-400">
                      Da <strong>{getAutoreLabel(item)}</strong> ·{" "}
                      {formatDataAnnuncio(item.created_at)}
                    </span>

                    {canManage && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="text-[10px] font-black uppercase tracking-widest text-blue-300 hover:text-white"
                        >
                          Modifica
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => onElimina(item.id)}
                          className="text-[10px] font-black uppercase tracking-widest text-red-400 hover:text-red-300"
                        >
                          Elimina
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
