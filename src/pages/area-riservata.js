import React, { useState } from "react";
import { useRouter } from "next/router";
import Layout from "@/components/Layout";
import SubNavBar from "@/components/SubNavBar";
import DelegheRicevuteCard from "@/components/area/DelegheRicevuteCard";
import TesseraQrCard from "@/components/area/TesseraQrCard";
import StoricoPartecipazioniCard from "@/components/area/StoricoPartecipazioniCard";
import GestioneDelegaCard from "@/components/area/GestioneDelegaCard";
import ProfiloCard from "@/components/area/ProfiloCard";
// Importa il controllo della scadenza prima dell'inizio attività
import { isOltreScadenzaDelega } from "@/lib/deleghe";
// Importa l'hook che centralizza dati, statistiche, configurazione, deleghe e azioni
import { useAreaRiservata } from "@/hooks/useAreaRiservata";
import AnnunciCard from "@/components/area/AnnunciCard";
import { useAnnunci } from "@/hooks/useAnnunci";

export default function AreaRiservata() {
  const router = useRouter();
  // Deriva la scheda attiva direttamente dalla query URL, con override locale al clic
  const [tabOverride, setTabOverride] = useState(null);
  const activeTab =
    tabOverride ?? (router.query?.tab === "profilo" ? "profilo" : "area");

  const {
    loading,
    profile,
    profileVerified,
    partecipazioni,
    stats,
    config,
    error,
    attivitaCorrente,
    delegazioneCorrente,
    delegheRicevute,
    sociAttivi,
    selectedDelegato,
    setSelectedDelegato,
    delegaError,
    delegaSuccess,
    delegaLoading,
    handleCreaDelega,
    handleRevocaDelega,
    handleAccettaDelega,
    handleRifiutaDelega,
    handleLogout,
  } = useAreaRiservata(router);

  const {
    annunci,
    loading: annunciLoading,
    saving: annunciSaving,
    error: annunciError,
    success: annunciSuccess,
    canManage: canManageAnnunci,
    creaAnnuncio,
    modificaAnnuncio,
    eliminaAnnuncio,
  } = useAnnunci(profileVerified ? profile : null);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) return null;

  const safeStats = stats ?? {
    presenze: partecipazioni?.length ?? 0,
    assenze: 0,
    tassoPresenza: 0,
    delegheUsateComeDelegante: 0,
    delegheUsateComeDelegato: 0,
  };

  const oltreScadenza = attivitaCorrente
    ? isOltreScadenzaDelega(attivitaCorrente)
    : false;

  const oreAnticipo = config?.ore_anticipo_delega;

  return (
    <Layout
      onLogoutClick={handleLogout}
      onMembriClick={() => {
        // Naviga direttamente alla gestione membri nella dashboard
        if (typeof window !== "undefined") {
          localStorage.setItem("unisp_active_tab", "membres");
        }
        router.push("/dashboard?tab=membres");
      }}
      onAdminClick={() => {
        // Naviga direttamente al pannello admin nella dashboard
        router.push("/dashboard?panel=admin");
      }}
      onAreaClick={() => {
        setTabOverride("area");
        if (router.query?.tab) {
          router.replace("/area-riservata", undefined, { shallow: true });
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      onProfiloClick={() => {
        // Naviga alla pagina dedicata del profilo
        router.push("/profilo");
      }}
    >
      <div className="space-y-6 max-w-2xl mx-auto">
        <SubNavBar
          role={profile?.tipologia_socio}
          activeTab="area"
          isAreaActive={activeTab === "area"}
          onLogoClick={() => {
            if (typeof window !== "undefined") {
              localStorage.setItem("unisp_active_tab", "dashboard");
            }
            router.push("/dashboard");
          }}
          onOpenArea={() => setTabOverride("area")}
        />

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-xs font-bold text-center">
            {error}
          </div>
        )}

        {activeTab === "area" ? (
          <div className="space-y-6">
            {/* Bacheca annunci filtrati per ruolo */}
            <AnnunciCard
              annunci={annunci}
              loading={annunciLoading}
              saving={annunciSaving}
              error={annunciError}
              success={annunciSuccess}
              canManage={profileVerified && canManageAnnunci}
              onCrea={creaAnnuncio}
              onModifica={modificaAnnuncio}
              onElimina={eliminaAnnuncio}
            />

            {/* Riepilogo sintetico dell'attività aperta in corso */}
            <div className="glass rounded-3xl border border-white/10 p-5 bg-slate-900/50">
              {attivitaCorrente ? (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-400">
                      Attività aperta ·{" "}
                      {attivitaCorrente.tipo || "DISTRIBUZIONE"}
                    </p>
                    <p className="text-sm font-black text-white mt-1">
                      {attivitaCorrente.data_attivita || "Data da definire"}
                      {attivitaCorrente.ora_attivita
                        ? ` · ${String(attivitaCorrente.ora_attivita).slice(0, 5)}`
                        : ""}
                    </p>
                    {attivitaCorrente.luogo && (
                      <p className="text-xs text-slate-400 mt-0.5">
                        {attivitaCorrente.luogo}
                      </p>
                    )}
                  </div>

                  <span
                    className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border self-start sm:self-center ${
                      oltreScadenza
                        ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                        : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                    }`}
                  >
                    {oltreScadenza
                      ? oreAnticipo
                        ? `Deleghe chiuse (< ${oreAnticipo}h)`
                        : "Deleghe chiuse"
                      : "Deleghe aperte"}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-400 font-bold">
                  Nessuna attività aperta al momento.
                </p>
              )}
            </div>

            {/* Statistiche personali del socio */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="glass rounded-2xl border border-white/10 p-4 bg-slate-900/50">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Presenze
                </p>
                <p className="text-2xl font-black text-emerald-400 mt-1">
                  {safeStats.presenze}
                </p>
              </div>

              <div className="glass rounded-2xl border border-white/10 p-4 bg-slate-900/50">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Assenze
                </p>
                <p className="text-2xl font-black text-red-400 mt-1">
                  {safeStats.assenze}
                </p>
              </div>

              <div className="glass rounded-2xl border border-white/10 p-4 bg-slate-900/50">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Tasso
                </p>
                <p className="text-2xl font-black text-blue-400 mt-1">
                  {safeStats.tassoPresenza}%
                </p>
              </div>

              <div className="glass rounded-2xl border border-white/10 p-4 bg-slate-900/50">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Deleghe usate
                </p>
                <p className="text-sm font-black text-white mt-2">
                  {safeStats.delegheUsateComeDelegante} ritiri ·{" "}
                  {safeStats.delegheUsateComeDelegato} aiutati
                </p>
              </div>
            </div>

            {/* Storico partecipazioni */}
            <StoricoPartecipazioniCard partecipazioni={partecipazioni} />

            {/* GESTIONE DELEGA RITIRO (UNISP) */}
            <GestioneDelegaCard
              delegazioneCorrente={delegazioneCorrente}
              attivitaCorrente={attivitaCorrente}
              sociAttivi={sociAttivi}
              selectedDelegato={selectedDelegato}
              onSelectDelegato={setSelectedDelegato}
              delegaError={delegaError}
              delegaSuccess={delegaSuccess}
              delegaLoading={delegaLoading}
              onCreaDelega={handleCreaDelega}
              onRevocaDelega={handleRevocaDelega}
              maxDeleghePerAnno={config?.max_deleghe_per_anno}
            />

            {/* DELEGHE RICEVUTE DA ACCETTARE / RIFIUTARE */}
            <DelegheRicevuteCard
              delegheRicevute={delegheRicevute}
              delegaLoading={delegaLoading}
              onAccetta={handleAccettaDelega}
              onRifiuta={handleRifiutaDelega}
              maxDelegheRicevute={config?.max_deleghe_ricevute}
            />
          </div>
        ) : (
          /* Scheda Profilo con Tessera QR all'inizio */
          <div className="space-y-6">
            <TesseraQrCard profile={profile} />
            <ProfiloCard profile={profile} />
          </div>
        )}
      </div>
    </Layout>
  );
}
