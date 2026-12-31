import React, { useState } from "react";
import { supabase } from "@/lib/supabase";

// Modale per inviare l'email di recupero password tramite Supabase Auth
export default function RecuperaPasswordModal({ isOpen, onClose, initialEmail = "" }) {
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg("Inserisci l'indirizzo email associato al tuo account.");
      return;
    }

    setSending(true);
    try {
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/aggiorna-password`
          : undefined;

      // Invia il link di ripristino password
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo,
      });

      if (error) {
        setErrorMsg(error.message || "Impossibile inviare l'email di recupero.");
        return;
      }

      setSuccessMsg(
        "Se l'account esiste, abbiamo inviato un link per reimpostare la password."
      );
    } catch (err) {
      setErrorMsg("Errore imprevisto durante l'invio dell'email.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-1000 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-slate-950/85 backdrop-blur-md"
        onClick={onClose}
      />
      <form
        onSubmit={handleSubmit}
        className="relative glass bg-slate-900 border border-white/10 rounded-[2.5rem] p-8 w-full max-w-sm space-y-4 shadow-2xl"
      >
        <h2 className="text-sm font-black uppercase tracking-widest text-white">
          Recupera Password
        </h2>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-2xl text-xs font-bold">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-4 py-3 rounded-2xl text-xs font-bold">
            {successMsg}
          </div>
        )}

        <input
          type="email"
          autoComplete="email"
          placeholder="La tua email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
        />

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 text-xs font-black uppercase tracking-widest"
          >
            Chiudi
          </button>
          <button
            type="submit"
            disabled={sending}
            className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest"
          >
            {sending ? "Invio..." : "Invia link"}
          </button>
        </div>
      </form>
    </div>
  );
}
