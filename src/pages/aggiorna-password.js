import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "@/lib/supabase";

// Pagina di destinazione del link di recupero password Supabase
export default function AggiornaPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    let active = true;

    // Controlla se esiste già una sessione attiva dal link di recupero
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active && session) {
        setReady(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || session) {
        setReady(true);
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (password.length < 8) {
      setErrorMsg("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("La conferma non coincide con la nuova password.");
      return;
    }

    setSubmitting(true);
    try {
      // Aggiorna la password dell'utente autenticato tramite token di recupero
      const { data: updateData, error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setErrorMsg(error.message || "Errore durante l'aggiornamento.");
        return;
      }

      // Registra la reimpostazione password nella tabella logs
      try {
        const authUser = updateData?.user;
        let membre = null;

        if (authUser?.id) {
          const { data: byAuth } = await supabase
            .from("membres")
            .select("id, nome, cognome")
            .eq("auth_user_id", authUser.id)
            .maybeSingle();
          membre = byAuth;
        }

        if (!membre && authUser?.email) {
          const { data: byEmail } = await supabase
            .from("membres")
            .select("id, nome, cognome")
            .ilike("email", authUser.email.trim().toLowerCase())
            .maybeSingle();
          membre = byEmail;
        }

        const fullName = membre
          ? `${membre.nome || ""} ${membre.cognome || ""}`.trim()
          : authUser?.email || "SYSTEM";

        await supabase.from("logs").insert([
          {
            operator_id: membre?.id || null,
            target_id: membre?.id || null,
            operator_name: fullName,
            target_name: fullName,
            action: "PASSWORD_RESET",
            details: `Password reimpostata tramite link di recupero (${authUser?.email || "email n/d"})`,
          },
        ]);
      } catch (logErr) {
        console.error("Errore salvataggio log PASSWORD_RESET:", logErr);
      }

      setSuccessMsg("Password reimpostata. Reindirizzamento al login...");
      setTimeout(() => {
        router.replace("/");
      }, 1500);
    } catch (err) {
      setErrorMsg("Errore imprevisto durante il salvataggio.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-unisp-bg text-slate-100 flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="glass bg-slate-900/90 border border-white/10 rounded-[2.5rem] p-8 w-full max-w-sm space-y-4 shadow-2xl"
      >
        <h1 className="text-sm font-black uppercase tracking-widest text-white">
          Nuova Password
        </h1>

        {!ready && !errorMsg && (
          <p className="text-xs text-slate-400">
            Verifica del link di recupero in corso... Se hai aperto questa
            pagina senza link, richiedi un nuovo reset dal login.
          </p>
        )}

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
          type="password"
          autoComplete="new-password"
          placeholder="Nuova password (min. 8 caratteri)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={!ready || submitting}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
        />

        <input
          type="password"
          autoComplete="new-password"
          placeholder="Conferma nuova password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={!ready || submitting}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={!ready || submitting}
          className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest transition-colors"
        >
          {submitting ? "Salvataggio..." : "Salva nuova password"}
        </button>
      </form>
    </main>
  );
}
