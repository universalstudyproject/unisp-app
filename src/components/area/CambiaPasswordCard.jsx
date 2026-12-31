import React, { useState } from "react";
import { supabase } from "@/lib/supabase";

// Consente al socio autenticato di aggiornare la propria password tramite Supabase Auth
export default function CambiaPasswordCard({ email }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!currentPassword) {
      setErrorMsg("Inserisci la password attuale.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMsg("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("La conferma non coincide con la nuova password.");
      return;
    }

    if (newPassword === currentPassword) {
      setErrorMsg("La nuova password deve essere diversa da quella attuale.");
      return;
    }

    setSubmitting(true);
    try {
      // Verifica la sessione e la password attuale prima dell'aggiornamento
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      const authEmail = session?.user?.email || email;
      if (sessionError || !authEmail) {
        setErrorMsg("Sessione non valida. Effettua nuovamente l'accesso.");
        return;
      }

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: currentPassword,
      });

      if (reauthError) {
        setErrorMsg("Password attuale non corretta.");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setErrorMsg(updateError.message || "Errore durante l'aggiornamento.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg("Password aggiornata con successo.");
    } catch (err) {
      setErrorMsg("Errore imprevisto durante il cambio password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-8 space-y-4 shadow-2xl"
    >
      <h2 className="text-sm font-black uppercase tracking-widest text-white mb-2">
        Sicurezza e Password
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

      <div className="space-y-3">
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Password attuale"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
        />

        <input
          type="password"
          autoComplete="new-password"
          placeholder="Nuova password (min. 8 caratteri)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
        />

        <input
          type="password"
          autoComplete="new-password"
          placeholder="Conferma nuova password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest transition-colors"
      >
        {submitting ? "Aggiornamento..." : "Aggiorna password"}
      </button>
    </form>
  );
}
