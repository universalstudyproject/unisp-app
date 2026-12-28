import React, { useState } from "react";
import { useDistribuzioneData } from "@/hooks/useDistribuzioneData";
import { importAlimentiCsvFile } from "@/lib/distribuzioneCsv";

// Icona di blocco per accesso negato all'inventario
function LockAlertIcon() {
  return (
    <svg
      className="w-10 h-10 mx-auto mb-4 text-red-400 drop-shadow-[0_0_20px_rgba(248,113,113,0.7)]"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
      />
    </svg>
  );
}

// Icona di avviso per formato CSV non valido
function WarningAlertIcon() {
  return (
    <svg
      className="w-10 h-10 mx-auto mb-4 text-red-400 drop-shadow-[0_0_20px_rgba(248,113,113,0.7)]"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
      />
    </svg>
  );
}

export default function DistribuzioneView({
  prenotazioni,
  user,
  createLog,
  onOpenDeleghe,
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [errorAlert, setErrorAlert] = useState(null);

  const {
    activeAttivitaId,
    alimentiLocali,
    fetchAlimentiOggi,
    handleEliminaCloud,
    isLoadingCloud,
    numeroDeleghe,
    staffCount,
  } = useDistribuzioneData({ createLog });

  const isAuthorized =
    user?.tipologia_socio?.toUpperCase() === "ADMIN" ||
    user?.tipologia_socio?.toUpperCase() === "STAFF";

  const handleUnauthorizedClick = () => {
    setErrorAlert({
      title: "Accesso Negato",
      message:
        "Non sei autorizzato a caricare o modificare l'inventario. Contatta lo staff per assistenza.",
      icon: <LockAlertIcon />,
    });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    importAlimentiCsvFile({
      file,
      attivitaId: activeAttivitaId,
      createLog,
      onSuccess: () => fetchAlimentiOggi(activeAttivitaId, { silent: false }),
      onError: ({ title, message }) =>
        setErrorAlert({ title, message, icon: <WarningAlertIcon /> }),
      onFinish: () => {
        setIsUploading(false);
        e.target.value = "";
      },
    });
  };

  const poidsStaff = staffCount * 3;
  const totalScans = Number(prenotazioni?.length) || 0;
  const totalDeleghe = Number(numeroDeleghe) || 0;
  const diviseurTotal = totalScans + totalDeleghe + poidsStaff;
  const finalDivisor = diviseurTotal > 0 ? diviseurTotal : 1;

  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-500 relative">
      {isAuthorized && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => onOpenDeleghe?.()}
            className="px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all bg-white/5 text-slate-300 border border-white/10 hover:text-white hover:bg-blue-600 hover:border-blue-500"
          >
            Deleghe
          </button>
        </div>
      )}

      {errorAlert && (
        <div className="fixed inset-0 z-4000 flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div
            className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
            onClick={() => setErrorAlert(null)}
          ></div>
          <div className="relative glass bg-slate-900 border border-red-500/50 w-full max-w-sm rounded-[3rem] p-8 text-center shadow-2xl shadow-red-900/20">
            {errorAlert.icon}
            <h2 className="text-white font-black text-xl mb-3 tracking-tighter uppercase">
              {errorAlert.title}
            </h2>
            <p className="text-slate-400 text-xs mb-8">{errorAlert.message}</p>
            <button
              onClick={() => setErrorAlert(null)}
              className="w-full bg-red-600/20 border border-red-500/50 py-4 rounded-2xl font-black text-red-400 uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all active:scale-95"
            >
              Ho capito
            </button>
          </div>
        </div>
      )}

      {/* Indicatore discreto durante il refresh in background */}
      {isLoadingCloud && alimentiLocali.length > 0 && (
        <div className="flex items-center gap-2 px-3 text-[10px] font-black uppercase tracking-widest text-blue-400">
          <span className="w-3 h-3 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></span>
          Aggiornamento...
        </div>
      )}

      {alimentiLocali.length === 0 ? (
        isLoadingCloud ? (
          <div className="glass p-12 rounded-[3rem] border border-white/10 shadow-2xl flex flex-col items-center text-center">
            <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mb-4"></div>
            <p className="text-blue-400 font-black text-[10px] uppercase tracking-widest animate-pulse">
              Sincronizzazione Cloud...
            </p>
          </div>
        ) : (
          <div className="glass p-8 rounded-[3rem] border border-white/10 shadow-2xl flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mb-4 border border-blue-500/30 shadow-[0_0_30px_rgba(59,130,246,0.3)]">
              <svg
                className="w-8 h-8 text-blue-400 drop-shadow-[0_0_15px_rgba(96,165,250,0.8)]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M12 3v17.25m0 0c1.4-1.4 4-2.25 6.5-2.25s5.1.85 6.5 2.25M12 20.25c-1.4-1.4-4-2.25-6.5-2.25s-5.1.85-6.5 2.25M12 3L3.75 8.25m8.25-5.25l8.25 5.25M3.75 8.25A2.25 2.25 0 0 0 6 10.5h-4.5a2.25 2.25 0 0 0 2.25-2.25v.008ZM20.25 8.25A2.25 2.25 0 0 0 18 10.5h4.5a2.25 2.25 0 0 0-2.25-2.25v.008Z"
                />
              </svg>
            </div>
            <h2 className="text-white font-black text-xl uppercase tracking-tighter mb-2">
              Import Alimenti
            </h2>
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mb-6">
              Persone attuali:{" "}
              <span className="text-emerald-400 text-sm">
                {prenotazioni?.length ?? 0}
              </span>
            </p>

            {isAuthorized ? (
              <label
                className={`w-full max-w-xs cursor-pointer ${
                  isUploading
                    ? "bg-slate-800"
                    : "bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30"
                } text-white py-4 px-8 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all inline-block active:scale-95`}
              >
                {isUploading ? "Elaborazione in corso..." : "Carica il file CSV"}
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isUploading}
                />
              </label>
            ) : (
              <button
                onClick={handleUnauthorizedClick}
                className="w-full max-w-xs cursor-pointer bg-slate-800/50 text-slate-400 border border-white/10 py-4 px-8 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all inline-block hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30"
              >
                Carica
              </button>
            )}
          </div>
        )
      ) : (
        <>
          <div className="flex justify-between items-end px-2">
            <div>
              <h2 className="text-blue-500 font-black text-sm uppercase tracking-tighter flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
                Distribuzione Odierna
              </h2>
              <span className="text-emerald-500 text-[10px] font-black uppercase tracking-widest block mt-0.5 ml-4">
                {new Date().toLocaleDateString("it-IT", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
              </span>
            </div>

            {isAuthorized && (
              <button
                onClick={handleEliminaCloud}
                className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2 rounded-xl text-[9px] font-black uppercase hover:bg-red-500/20 transition-colors active:scale-95"
              >
                Elimina
              </button>
            )}
          </div>

          <div className="glass rounded-4xl border border-white/10 overflow-hidden shadow-2xl bg-slate-900/50">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="p-4 text-[9px] uppercase tracking-widest text-slate-400 font-black">
                      Prodotto
                    </th>
                    <th className="p-4 text-[9px] uppercase tracking-widest text-blue-400 font-black text-right">
                      quantita
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {alimentiLocali.map((item, idx) => {
                    const qta = Number(item.quantita) || 0;
                    const divisione = qta / finalDivisor;
                    let risultato = Math.floor(divisione);
                    if (risultato < 1) risultato = 1;

                    return (
                      <tr
                        key={item.id ?? idx}
                        className="hover:bg-white/5 transition-colors"
                      >
                        <td className="p-3 text-xs text-white font-bold uppercase tracking-tight">
                          {item.prodotto}
                        </td>
                        <td className="p-3 text-base text-emerald-400 font-black text-right">
                          {risultato}{" "}
                          <span className="text-[9px] text-emerald-600 ml-1">
                            {item.unita_metrica}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
