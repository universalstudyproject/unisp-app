import React from "react";

// Mostra stato del socio, identità e QR code se il profilo è ATTIVO
export default function TesseraQrCard({ profile }) {
  if (!profile) return null;

  const stato = (profile.stato || "INATTIVO").toUpperCase();
  const isAttivo = stato === "ATTIVO";
  const qrImageUrl = profile.codice_qr
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(profile.codice_qr)}`
    : null;

  const badgeStyle =
    stato === "ATTIVO"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : stato === "INATTIVO"
        ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
        : "bg-red-500/15 text-red-400 border-red-500/30";

  return (
    <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-8 text-center space-y-5 shadow-2xl">
      <div className="space-y-1">
        <p className="text-[10px] font-black uppercase tracking-widest text-blue-400">
          {profile.tipologia_socio || "PASSIVO"}
        </p>
        <h1 className="text-2xl font-black text-white uppercase">
          {profile.nome} {profile.cognome}
        </h1>
      </div>

      <div className="flex justify-center">
        <span
          className={`px-4 py-1.5 rounded-full border text-xs font-black uppercase tracking-widest ${badgeStyle}`}
        >
          Stato: {stato}
        </span>
      </div>

      {isAttivo && qrImageUrl ? (
        <div className="bg-white p-5 rounded-3xl inline-block shadow-xl">
          <img
            src={qrImageUrl}
            alt={`QR ${profile.codice_qr}`}
            className="w-48 h-48 mx-auto"
          />
          <p className="text-slate-900 font-black tracking-[0.35em] text-sm mt-3">
            {profile.codice_qr}
          </p>
        </div>
      ) : (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 text-xs text-slate-300 leading-relaxed">
          Il tuo QR Code e la tessera digitale saranno visibili solo quando il
          tuo profilo risulterà <strong>ATTIVO</strong>. Contatta la segreteria
          per completare la verifica.
        </div>
      )}
    </div>
  );
}
