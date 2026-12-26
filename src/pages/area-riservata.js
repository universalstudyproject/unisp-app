import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Layout from "@/components/Layout";
import SubNavBar from "@/components/SubNavBar";

import { supabase } from "@/lib/supabase";

export default function AreaRiservata() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [partecipazioni, setPartecipazioni] = useState([]);
  const [activeTab, setActiveTab] = useState("area"); // "area" | "profilo"
  const [error, setError] = useState("");

  // --- STATI PER LE DELEGHE (UNISP) ---
  const [delegazioneCorrente, setDelegazioneCorrente] = useState(null);
  const [sociAttivi, setSociAttivi] = useState([]);
  const [selectedDelegato, setSelectedDelegato] = useState("");
  const [dataDelega, setDataDelega] = useState("");
  const [delegaError, setDelegaError] = useState("");
  const [delegaSuccess, setDelegaSuccess] = useState("");
  const [delegaLoading, setDelegaLoading] = useState(false);

  useEffect(() => {
    if (!router.isReady) return;
    if (router.query?.tab === "profilo") {
      setActiveTab("profilo");
    }
  }, [router.isReady, router.query?.tab]);

  // Funzione per caricare la delega attiva e i soci attivi disponibili
  const loadDelegheData = async (memberId) => {
    if (!memberId) return;

    try {
      // Carica eventuale delega attiva creata da questo socio (delegante)
      const { data: delData, error: delErr } = await supabase
        .from("deleghe")
        .select(
          "id, delegato_id, stato, data_delega, delegato:membres!delegato_id(id, nome, cognome, email)",
        )
        .eq("delegante_id", memberId)
        .eq("stato", "ATTIVA")
        .maybeSingle();

      if (!delErr) {
        setDelegazioneCorrente(delData || null);
      }

      // Carica i soci ATTIVI escluso sé stesso per la selezione del delegato
      const { data: sociData, error: sociErr } = await supabase
        .from("membres")
        .select("id, nome, cognome, stato, tipologia_socio")
        .eq("stato", "ATTIVO")
        .neq("id", memberId);

      if (!sociErr && sociData) {
        setSociAttivi(sociData);
      }
    } catch (err) {
      console.error("Errore caricamento deleghe:", err);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // Lettura cache solo lato client dopo il mount
    let cachedProfile = null;
    try {
      const stored = localStorage.getItem("unisp_user");
      if (stored) {
        cachedProfile = JSON.parse(stored);
        if (cachedProfile && isMounted) {
          setProfile(cachedProfile);
          setLoading(false);
          loadDelegheData(cachedProfile.id);
        }
      }
    } catch (e) {
      // Ignora eventuali dati corrotti in localStorage
    }

    const loadMemberData = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        let memberProfile = cachedProfile;

        if (session?.user) {
          const { data, error: profErr } = await supabase
            .from("membres")
            .select("*")
            .eq("auth_user_id", session.user.id)
            .maybeSingle();

          if (profErr) throw profErr;
          if (data) memberProfile = data;
        }

        if (!memberProfile) {
          router.replace("/");
          return;
        }

        const ruolo = memberProfile.tipologia_socio?.toUpperCase();
        if (["ADMIN", "STAFF"].includes(ruolo)) {
          router.replace("/dashboard");
          return;
        }

        if (!isMounted) return;
        setProfile(memberProfile);
        localStorage.setItem("unisp_user", JSON.stringify(memberProfile));

        await loadDelegheData(memberProfile.id);

        const { data: partData, error: partErr } = await supabase
          .from("partecipazioni")
          .select(
            "id, checked_in_at, numero_giornaliero, stato, attivita ( tipo, data_attivita, luogo )",
          )
          .eq("membre_id", memberProfile.id)
          .order("checked_in_at", { ascending: false });

        if (!partErr && isMounted) {
          setPartecipazioni(partData || []);
        }
      } catch (err) {
        console.error("Errore caricamento area riservata:", err);
        if (isMounted) {
          setError("Impossibile caricare i dati del profilo.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadMemberData();
    return () => {
      isMounted = false;
    };
  }, [router]);

  // Gestione creazione delega
  const handleCreaDelega = async (e) => {
    e.preventDefault();
    setDelegaError("");
    setDelegaSuccess("");

    if (!selectedDelegato) {
      setDelegaError("Seleziona un socio ATTIVO a cui delegare il ritiro.");
      return;
    }

    if (selectedDelegato === profile.id) {
      setDelegaError("Non puoi delegare te stesso.");
      return;
    }

    setDelegaLoading(true);
    try {
      // 1. Verifica che il delegato sia effettivamente ATTIVO
      const { data: delegatoCheck, error: degCheckErr } = await supabase
        .from("membres")
        .select("id, stato, nome, cognome")
        .eq("id", selectedDelegato)
        .single();

      if (
        degCheckErr ||
        !delegatoCheck ||
        delegatoCheck.stato?.toUpperCase() !== "ATTIVO"
      ) {
        setDelegaError("Il socio selezionato non è attivo.");
        setDelegaLoading(false);
        return;
      }

      // 2. Controllo duplicati (il delegante non può avere più di una delega ATTIVA)
      const { data: existingActive } = await supabase
        .from("deleghe")
        .select("id")
        .eq("delegante_id", profile.id)
        .eq("stato", "ATTIVA")
        .maybeSingle();

      if (existingActive) {
        setDelegaError(
          "Hai già una delega ATTIVA registrata. Revocala prima di crearne una nuova.",
        );
        setDelegaLoading(false);
        return;
      }

      // 3. Controllo catena semplice: evita di delegare chi ha già una delega ATTIVA come delegante
      const { data: chainCheck } = await supabase
        .from("deleghe")
        .select("id")
        .eq("delegante_id", selectedDelegato)
        .eq("stato", "ATTIVA")
        .maybeSingle();

      if (chainCheck) {
        setDelegaError(
          "Il socio selezionato ha già delegato il proprio ritiro e non può ricevere deleghe.",
        );
        setDelegaLoading(false);
        return;
      }

      // 4. Inserimento nuova delega con stato ATTIVA
      const { error: insertErr } = await supabase.from("deleghe").insert([
        {
          delegante_id: profile.id,
          delegato_id: selectedDelegato,
          data_delega: dataDelega || null,
          stato: "ATTIVA",
        },
      ]);

      if (insertErr) throw insertErr;

      setDelegaSuccess("Delega creata con successo.");
      setSelectedDelegato("");
      setDataDelega("");
      await loadDelegheData(profile.id);
    } catch (err) {
      console.error("Errore creazione delega:", err);
      setDelegaError("Errore durante la creazione della delega.");
    } finally {
      setDelegaLoading(false);
    }
  };

  // Gestione revoca delega
  const handleRevocaDelega = async (delegaId) => {
    setDelegaError("");
    setDelegaSuccess("");
    setDelegaLoading(true);
    try {
      const { error: updateErr } = await supabase
        .from("deleghe")
        .update({ stato: "REVOCATA" })
        .eq("id", delegaId);

      if (updateErr) throw updateErr;

      setDelegaSuccess("Delega revocata con successo.");
      setDelegazioneCorrente(null);
      await loadDelegheData(profile.id);
    } catch (err) {
      console.error("Errore revoca delega:", err);
      setDelegaError("Errore durante la revoca della delega.");
    } finally {
      setDelegaLoading(false);
    }
  };

  // Gestione uscita dall'applicazione
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Errore signOut:", err);
    } finally {
      localStorage.removeItem("unisp_user");
      localStorage.removeItem("unisp_active_tab");
      window.location.href = "/";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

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
    <Layout
      onLogoutClick={handleLogout}
      onProfiloClick={() => {
        setActiveTab("profilo");
        if (router.query?.tab !== "profilo") {
          router.replace("/area-riservata?tab=profilo", undefined, {
            shallow: true,
          });
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      <div className="space-y-6 max-w-2xl mx-auto">
        <SubNavBar
          role={profile?.tipologia_socio}
          activeTab="area"
          isAreaActive={activeTab === "area"}
          onLogoClick={() => router.push("/dashboard")}
          onOpenArea={() => setActiveTab("area")}
        />

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-xs font-bold text-center">
            {error}
          </div>
        )}

        {activeTab === "area" ? (
          <div className="space-y-6">
            {/* Stato e Tessera QR */}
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
                  Il tuo QR Code e la tessera digitale saranno visibili solo
                  quando il tuo profilo risulterà <strong>ATTIVO</strong>.
                  Contatta la segreteria per completare la verifica.
                </div>
              )}
            </div>

            {/* Storico partecipazioni */}
            <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
              <h2 className="text-xs font-black uppercase tracking-widest text-slate-300">
                Storico Partecipazioni
              </h2>

              {partecipazioni.length === 0 ? (
                <p className="text-slate-500 text-xs text-center py-6">
                  Nessuna partecipazione registrata al momento.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {partecipazioni.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between bg-white/5 border border-white/5 rounded-2xl px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="text-white font-bold uppercase">
                          {p.attivita?.tipo || "ATTIVITÀ"}
                        </p>
                        <p className="text-slate-400 text-[11px]">
                          {p.attivita?.data_attivita
                            ? p.attivita.data_attivita
                                .split("-")
                                .reverse()
                                .join("/")
                            : p.checked_in_at
                              ? new Date(p.checked_in_at).toLocaleDateString(
                                  "it-IT",
                                )
                              : "-"}
                          {p.attivita?.luogo ? ` · ${p.attivita.luogo}` : ""}
                        </p>
                      </div>
                      <span className="text-blue-400 font-black">
                        {p.numero_giornaliero
                          ? `N° ${p.numero_giornaliero}`
                          : p.stato || "REGISTRATO"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* GESTIONE DELEGA RITIRO (UNISP) */}
            <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xs font-black uppercase tracking-widest text-blue-400">
                  Gestione Delega Ritiro
                </h2>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Socio Assente
                </span>
              </div>

              {delegaError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-2xl text-xs font-bold text-center">
                  {delegaError}
                </div>
              )}

              {delegaSuccess && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-3 rounded-2xl text-xs font-bold text-center">
                  {delegaSuccess}
                </div>
              )}

              {delegazioneCorrente ? (
                <div className="bg-white/5 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Delegato Assegnato
                      </p>
                      <p className="text-white font-black uppercase text-sm mt-0.5">
                        {delegazioneCorrente.delegato?.nome}{" "}
                        {delegazioneCorrente.delegato?.cognome}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-widest">
                      {delegazioneCorrente.stato}
                    </span>
                  </div>
                  {delegazioneCorrente.data_delega && (
                    <p className="text-slate-400 text-xs">
                      Data:{" "}
                      {delegazioneCorrente.data_delega
                        .split("-")
                        .reverse()
                        .join("/")}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={delegaLoading}
                    onClick={() => handleRevocaDelega(delegazioneCorrente.id)}
                    className="w-full mt-2 py-2.5 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 text-xs font-black uppercase tracking-widest hover:bg-red-600/30 transition-all"
                  >
                    {delegaLoading ? "Elaborazione..." : "Revoca Delega"}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreaDelega} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                      Seleziona Socio ATTIVO Delegato
                    </label>
                    <select
                      value={selectedDelegato}
                      onChange={(e) => setSelectedDelegato(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-white text-xs font-bold outline-none focus:border-blue-500"
                    >
                      <option value="">-- Seleziona socio delegato --</option>
                      {sociAttivi.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nome} {s.cognome} ({s.tipologia_socio})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                      Data o Attività (Opzionale)
                    </label>
                    <input
                      type="date"
                      value={dataDelega}
                      onChange={(e) => setDataDelega(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 rounded-2xl px-4 py-3 text-white text-xs font-bold outline-none focus:border-blue-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={delegaLoading}
                    className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-600/30 transition-all active:scale-95"
                  >
                    {delegaLoading ? "Creazione in corso..." : "Crea Delega"}
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          /* Scheda Profilo */
          <div className="glass bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-8 space-y-4 shadow-2xl">
            <h2 className="text-sm font-black uppercase tracking-widest text-white mb-2">
              Dati del Profilo
            </h2>

            {[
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
            ].map(([label, val]) => (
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
          </div>
        )}
      </div>
    </Layout>
  );
}
