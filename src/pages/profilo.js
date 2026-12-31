import React from "react";
import { useRouter } from "next/router";
import Layout from "@/components/Layout";
import CambiaPasswordCard from "@/components/area/CambiaPasswordCard";
import SubNavBar from "@/components/SubNavBar";
import TesseraQrCard from "@/components/area/TesseraQrCard";
import ProfiloCard from "@/components/area/ProfiloCard";
// Riutilizza lo stesso hook per profilo, verifica sessione e logout
import { useAreaRiservata } from "@/hooks/useAreaRiservata";

export default function ProfiloPage() {
  const router = useRouter();
  const { loading, profile, error, handleLogout } = useAreaRiservata(router);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <Layout onLogoutClick={handleLogout}>
      <div className="space-y-6 max-w-2xl mx-auto">
        <SubNavBar
          role={profile?.tipologia_socio}
          activeTab="profilo"
          onLogoClick={() => {
            if (typeof window !== "undefined") {
              localStorage.setItem("unisp_active_tab", "dashboard");
            }
            router.push("/dashboard");
          }}
          onOpenArea={() => router.push("/area-riservata")}
        />

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-xs font-bold text-center">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <TesseraQrCard profile={profile} />
          <ProfiloCard profile={profile} />
          <CambiaPasswordCard email={profile?.email} />
        </div>
      </div>
    </Layout>
  );
}
