import React from "react";

// Modale per scansione QR tramite fotocamera o inserimento manuale del codice
export default function QrScannerModal({
  isOpen,
  manualInput = false,
  setManualInput,
  manualCode = "",
  setManualCode,
  onClose,
  onScanSuccess,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-unisp-bg z-200 flex flex-col items-center">
      <div className="p-6 w-full flex justify-between items-center bg-slate-900/80 text-white border-b border-white/5">
        <span className="font-black text-blue-500 text-[10px] uppercase tracking-widest">
          {manualInput ? "Inserimento Manuale" : "Scanner Attivo"}
        </span>
        <button
          type="button"
          onClick={() => {
            setManualInput(false);
            onClose();
          }}
          className="bg-white/10 w-10 h-10 rounded-full text-2xl"
        >
          &times;
        </button>
      </div>
      <div className="w-full grow flex flex-col items-center justify-center p-6">
        {!manualInput ? (
          <div className="w-full flex flex-col items-center">
            <div
              id="reader"
              className="w-full max-w-sm rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setManualInput(true)}
              className="mt-10 bg-white/5 border border-white/10 px-6 py-3 rounded-2xl text-blue-400 text-[10px] font-black uppercase"
            >
              Codice Manuale
            </button>
          </div>
        ) : (
          <div className="glass w-full max-w-sm p-10 rounded-[3rem] border border-white/10 text-center space-y-6 shadow-2xl">
            <input
              type="text"
              autoFocus
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-2xl px-4 py-5 text-white text-center font-black tracking-[0.4em] outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onScanSuccess(manualCode);
                setManualCode("");
                setManualInput(false);
              }}
              className="w-full bg-blue-600 py-4 rounded-2xl font-black text-white uppercase tracking-widest"
            >
              Conferma
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
