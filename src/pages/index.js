import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "@/lib/supabase";
import RecuperaPasswordModal from "@/components/auth/RecuperaPasswordModal";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isShaking, setIsShaking] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [showRecuperaModal, setShowRecuperaModal] = useState(false);
  const router = useRouter();

  // Recupera il profilo in public.membres tramite auth_user_id (con fallback su email)
  const fetchAndLinkProfile = async (authUser) => {
    const cleanEmail = authUser.email?.trim().toLowerCase();

    // 1. Tentativo principale tramite auth_user_id
    let { data: profile, error: profileError } = await supabase
      .from("membres")
      .select("*")
      .eq("auth_user_id", authUser.id)
      .maybeSingle();

    if (profileError) {
      throw new Error("Errore durante il recupero del profilo membro");
    }

    // 2. Fallback su email e collegamento automatico di auth_user_id
    if (!profile && cleanEmail) {
      const { data: byEmail, error: emailError } = await supabase
        .from("membres")
        .select("*")
        .ilike("email", cleanEmail)
        .maybeSingle();

      if (emailError) {
        throw new Error("Errore durante la ricerca del profilo via email");
      }

      if (byEmail) {
        const { data: linked, error: linkError } = await supabase
          .from("membres")
          .update({ auth_user_id: authUser.id })
          .eq("id", byEmail.id)
          .select("*")
          .single();

        if (linkError) {
          throw new Error("Impossibile collegare auth_user_id al profilo");
        }
        profile = linked;
      }
    }

    return profile;
  };

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !data?.session?.user) {
          localStorage.removeItem("unisp_user");
          if (active) setIsChecking(false);
          return;
        }

        const profile = await fetchAndLinkProfile(data.session.user);
        if (!profile || profile.stato !== "ATTIVO") {
          localStorage.removeItem("unisp_user");
          if (active) setIsChecking(false);
          return;
        }

        localStorage.setItem("unisp_user", JSON.stringify(profile));
        router.replace("/dashboard");
      } catch (err) {
        console.error("Errore controllo sessione:", err);
        localStorage.removeItem("unisp_user");
        if (active) setIsChecking(false);
      }
    };

    checkSession();
    return () => {
      active = false;
    };
  }, [router]);

  // Registra un evento nella tabella logs
  const createLog = async (
    action,
    operatorId,
    operatorName,
    details,
    targetId = null,
    targetName = null,
  ) => {
    try {
      await supabase.from("logs").insert([
        {
          action,
          operator_id: operatorId,
          operator_name: operatorName,
          details,
          target_id: targetId,
          target_name: targetName,
        },
      ]);
    } catch (err) {
      console.error("Errore durante il salvataggio del log:", err);
    }
  };

  const triggerShake = (message) => {
    setError(message);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
  };

  const attemptLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const cleanEmail = email.trim().toLowerCase();

    try {
      // 1. Autenticazione tramite Supabase Auth
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

      if (authError || !authData?.user) {
        await createLog(
          "LOGIN_FAILED",
          null,
          "SYSTEM",
          `Tentativo di accesso fallito per l'email: ${cleanEmail}`,
        );
        throw new Error("Credenziali non valide");
      }

      // 2. Recupero profilo applicativo in public.membres
      const profile = await fetchAndLinkProfile(authData.user);

      if (!profile) {
        await supabase.auth.signOut();
        await createLog(
          "LOGIN_FAILED",
          null,
          "SYSTEM",
          `Profilo membres non trovato per auth_user_id: ${authData.user.id}`,
        );
        throw new Error("Profilo associativo non trovato");
      }

      // 3. Controllo stato del socio
      if (profile.stato !== "ATTIVO") {
        await supabase.auth.signOut();
        await createLog(
          "LOGIN_BLOCKED",
          profile.id,
          `${profile.nome} ${profile.cognome}`,
          `Accesso bloccato per stato: ${profile.stato}`,
        );
        throw new Error(`Account non attivo (stato: ${profile.stato})`);
      }

      // 4. Log successo, sincronizzazione localStorage e redirect
      await createLog(
        "LOGIN_SUCCESS",
        profile.id,
        `${profile.nome} ${profile.cognome}`,
        `Accesso effettuato correttamente (${profile.tipologia_socio})`,
      );

      localStorage.setItem("unisp_user", JSON.stringify(profile));
      router.replace("/dashboard");
    } catch (err) {
      triggerShake(err.message || "Errore di accesso");
    } finally {
      setLoading(false);
    }
  };

  if (isChecking) return <div className="min-h-screen bg-unisp-bg" />;

  return (
    <div className="fixed inset-0 bg-unisp-bg z-1000 flex items-center justify-center p-5">
      <div
        className={`glass w-full max-w-sm p-8 rounded-[2.5rem] space-y-6 text-center shadow-2xl transition-all duration-300 ${isShaking ? "animate-shake" : ""}`}
      >
        <h1 className="text-2xl font-black italic text-white uppercase tracking-tighter">
          UNISP <span className="text-blue-500 font-light">SYSTEM</span>
        </h1>
        <p className="text-slate-400 text-sm italic">Effettua l&apos;accesso</p>
        <form onSubmit={attemptLogin} className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-4 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-500"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-4 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-500"
            required
          />
          <div
            className={`overflow-hidden transition-all duration-300 ${error ? "max-h-12 opacity-100" : "max-h-0 opacity-0"}`}
          >
            <div className="bg-red-500/10 border border-red-500/20 py-2 rounded-xl">
              <p className="text-red-500 text-[10px] font-black uppercase tracking-[0.2em] animate-pulse">
                ⚠️ {error}
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 py-4 rounded-xl font-bold hover:bg-blue-700 transition-all text-white uppercase tracking-widest shadow-lg shadow-blue-600/20 active:scale-95 disabled:opacity-50"
          >
            {loading ? "VERIFICA IN CORSO..." : "ACCEDI"}
          </button>
        </form>
        <div className="pt-2 flex flex-col gap-2">
          {/* Apre il modale di recupero password precompilando l'email se presente */}
          <button
            type="button"
            onClick={() => setShowRecuperaModal(true)}
            className="text-blue-400 text-xs hover:underline transition-colors"
          >
            Password dimenticata?
          </button>
          {/* Usa la navigazione lato client di Next.js per evitare un reload completo */}
          <button
            type="button"
            onClick={() => router.push("/registrazione")}
            className="text-slate-400 text-xs hover:text-blue-400 transition-colors"
          >
            Non hai un account?{" "}
            <span className="font-bold underline">Registrati</span>
          </button>
        </div>

        <RecuperaPasswordModal
          isOpen={showRecuperaModal}
          onClose={() => setShowRecuperaModal(false)}
          initialEmail={email}
        />
      </div>
      <style jsx>{`
        @keyframes shake {
          0%,
          100% {
            transform: translateX(0);
          }
          25% {
            transform: translateX(-6px);
          }
          75% {
            transform: translateX(6px);
          }
        }
        .animate-shake {
          animation: shake 0.15s ease-in-out 0s 2;
          border-color: rgba(239, 68, 68, 0.5) !important;
        }
        .glass {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }
      `}</style>
    </div>
  );
}
