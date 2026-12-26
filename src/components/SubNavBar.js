import React from "react";
import Image from "next/image";

// Barra di navigazione condivisa tra dashboard e area riservata
export default function SubNavBar({
  role,
  activeTab = "dashboard",
  onLogoClick,
  onSelectTab,
  onOpenArea,
  isAreaActive = false,
}) {
  const ruolo = role?.toUpperCase();
  const canViewOpsTabs = ["STAFF", "ADMIN", "VOLONTARIO"].includes(ruolo);
  const isAdminOrStaff = ["STAFF", "ADMIN"].includes(ruolo);

  return (
    <nav className="bg-slate-900/90 border border-white/10 backdrop-blur-xl h-14 rounded-full px-2 flex items-center shadow-2xl sticky top-2 z-[90]">
      <button
        type="button"
        onClick={onLogoClick}
        className={`w-10 h-10 rounded-full bg-white flex items-center justify-center ml-1 flex-shrink-0 shadow-lg p-0.5 overflow-hidden transition-all active:scale-90 ${
          activeTab === "dashboard" && !isAreaActive ? "ring-2 ring-blue-500" : ""
        }`}
      >
        <Image
          src="/logo-unisp.png"
          alt="Home"
          width={40}
          height={40}
          className="object-contain p-1"
          priority
        />
      </button>

      <div className="flex grow justify-center gap-6 px-4">
        {canViewOpsTabs ? (
          <>
            <button
              type="button"
              onClick={() => onSelectTab?.("passages")}
              className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                activeTab === "passages"
                  ? "text-blue-500"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Prenotazioni
            </button>
            <button
              type="button"
              onClick={() => onSelectTab?.("distribuzione")}
              className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                activeTab === "distribuzione"
                  ? "text-blue-500"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Distribuzione
            </button>
            {isAdminOrStaff && (
              <button
                type="button"
                onClick={() => onSelectTab?.("deleghe")}
                className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
                  activeTab === "deleghe"
                    ? "text-blue-500"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                Deleghe
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenArea}
            className={`text-[10px] font-black uppercase tracking-widest transition-colors ${
              isAreaActive
                ? "text-blue-500"
                : "text-blue-400 hover:text-blue-300"
            }`}
          >
            La Mia Area
          </button>
        )}
      </div>
    </nav>
  );
}
