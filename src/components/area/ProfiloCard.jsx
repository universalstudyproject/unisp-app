import React from "react";

// Mostra i dati anagrafici, accademici e i documenti caricati del socio
export default function ProfiloCard({ profile, associazioneConfig }) {
  if (!profile) return null;

  const campiProfilo = [
    ["Nome", profile.nome],
    ["Cognome", profile.cognome],
    ["Email", profile.email],
    ["Telefono", profile.telefono],
    ["Codice Fiscale", profile.codice_fiscale],
    ["Tipologia Socio", profile.tipologia_socio],
    ["Studente", profile.is_studente ? "Sì" : "No"],
    ...(profile.is_studente
      ? [
          ["Matricola", profile.matricola],
          ["Corso di Laurea", profile.nome_corso],
          ["Anno di Corso", profile.anno_corso],
        ]
      : []),
  ];

  const nomeAssociazione = associazioneConfig?.nome_associazione;
  const emailSupporto = associazioneConfig?.email_supporto;
  const citta = associazioneConfig?.citta;

  return (
    <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-8 space-y-4 shadow-2xl">
      <h2 className="text-sm font-black uppercase tracking-widest text-white mb-2">
        Dati del Profilo
      </h2>

      {campiProfilo.map(([label, val]) => (
        <div
          key={label}
          className="flex justify-between items-center bg-white/5 border border-white/5 rounded-2xl px-4 py-3 text-xs"
        >
          <span className="text-slate-400 uppercase font-bold text-[10px]">
            {label}
          </span>
          <span className="text-white font-semibold">{val || "-"}</span>
        </div>
      ))}

      <div className="pt-2 flex flex-wrap gap-3">
        {profile.documento_id_url && (
          <a
            href={profile.documento_id_url}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-300 text-xs font-bold"
          >
            Documento d&apos;identità
          </a>
        )}
        {profile.certificato_iscrizione_url && (
          <a
            href={profile.certificato_iscrizione_url}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold"
          >
            Certificato iscrizione
          </a>
        )}
      </div>

      {(nomeAssociazione || emailSupporto || citta) && (
        <div className="pt-3 border-t border-white/10 text-[11px] text-slate-400">
          {nomeAssociazione && (
            <span className="font-semibold text-slate-300">
              {nomeAssociazione}
            </span>
          )}
          {citta && <span>{nomeAssociazione ? ` · ${citta}` : citta}</span>}
          {emailSupporto && (
            <span>
              {(nomeAssociazione || citta) ? " · " : ""}
              {emailSupporto}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
