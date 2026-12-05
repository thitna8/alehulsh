import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ShieldCheck, Download, RefreshCw } from "lucide-react";
import { BRAND } from "../constants";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { useServiceWorkerUpdate } from "../hooks/useServiceWorkerUpdate";
import { setQuickExit, setRole, useAppState } from "../lib/store";
import type { Role } from "../types";
import BottomNavigation from "./BottomNavigation";
import { BrandMark, Button } from "./kit";
import PinLockOverlay from "./PinLockOverlay";

/* --- Quick Exit Neutral Decoy --- */
function QuickExitDecoy({ fullBleed }: { fullBleed: boolean }) {
  return (
    <div
      className={`flex flex-col items-center justify-center bg-[#F8F9FA] p-8 text-center ${
        fullBleed ? "min-h-[100dvh]" : "min-h-[700px]"
      }`}
    >
      <div className="w-full max-w-xs rounded-2xl border border-[#D9E2EC] bg-white p-6 shadow-sm">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-[#627D98]">Daily Notes</p>
        <h2 className="mt-2 font-display text-[22px] font-bold text-[#102A43]">Weather Today</h2>
        <p className="mt-2 text-[15px] text-[#486581]">Addis Ababa — 24°C, partly cloudy</p>
        <p className="mt-1 text-[13px] text-[#829AB1]">Humidity 45% · Wind 8 km/h</p>
        <div className="mt-5 border-t border-[#E4E7EC] pt-4 text-left text-[13px] text-[#486581]">
          <p className="font-semibold text-[#102A43]">Shopping Checklist</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>Teff flour &amp; coffee beans</li>
            <li>Notebook &amp; charger cable</li>
          </ul>
        </div>
        <button
          type="button"
          onClick={() => setQuickExit(false)}
          className="mt-6 text-[13px] font-medium text-[#1E7F74] underline underline-offset-2"
        >
          Return to session
        </button>
      </div>
    </div>
  );
}

/* --- Desktop Demo Role Switcher Sidebar (hidden on mobile / standalone PWA) --- */
function DesktopEvaluatorPanel() {
  const { role } = useAppState();
  const { canInstall, promptInstall } = usePWAInstall();
  const [open, setOpen] = useState(false);

  const roles: { value: Role; label: string }[] = [
    { value: "user", label: "Woman / User" },
    { value: "worker", label: "Assistance Worker" },
    { value: "admin", label: "Admin Console" },
  ];

  return (
    <aside className="hidden w-60 shrink-0 flex-col gap-4 lg:flex">
      <div className="flex items-center gap-3">
        <BrandMark size={36} />
        <div>
          <p className="font-display text-[16px] font-bold text-[#102A43]">{BRAND.name}</p>
          <p className="text-[13px] text-[#486581]">{BRAND.amharic} · PWA Demo</p>
        </div>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between rounded-xl border border-[#D9E2EC] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#102A43] shadow-xs"
          aria-expanded={open}
        >
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#1E7F74]" />
            {roles.find((r) => r.value === role)?.label || "Select role"}
          </span>
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open && (
          <div className="absolute top-full left-0 z-30 mt-1 w-full rounded-xl border border-[#D9E2EC] bg-white shadow-lg">
            {roles.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => {
                  setRole(r.value);
                  setOpen(false);
                }}
                className={`block w-full px-4 py-2.5 text-left text-[14px] font-medium hover:bg-[#EAF2FB] ${
                  r.value === role ? "bg-[#EAF2FB] font-semibold text-[#102A43]" : "text-[#486581]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {canInstall && (
        <Button variant="secondary" full onClick={() => void promptInstall()} className="!min-h-[42px] !text-[13px]">
          <Download className="h-4 w-4" /> Install PWA
        </Button>
      )}

      <div className="rounded-xl border border-[#D9E2EC] bg-white p-4">
        <p className="mb-1.5 text-[13px] font-semibold text-[#102A43]">Prototype Notes</p>
        <ul className="list-disc space-y-1 pl-4 text-[12px] leading-relaxed text-[#486581]">
          <li>Mobile &amp; installed PWAs render full-bleed automatically</li>
          <li>SOS, Support Hub &amp; Learn are always free</li>
          <li>Payments &amp; nearby availability are simulated locally</li>
          <li>Quick Exit switches instantly to a neutral notes decoy</li>
        </ul>
      </div>

      <div className="mt-auto text-[12px] text-[#627D98]">
        <p>Amharic-ready · Safe-area aware</p>
        <p className="mt-0.5">Currency: ETB · {BRAND.city}</p>
      </div>
    </aside>
  );
}

/* --- Non-intrusive Update Banner (never shown mid-SOS) --- */
function UpdateAvailableBanner() {
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate();
  const { sosRequest } = useAppState();
  const sosActive =
    Boolean(sosRequest) &&
    !["idle", "completed", "cancelled", "none_available"].includes(sosRequest!.status);

  if (!updateAvailable || sosActive) return null;

  return (
    <div className="flex items-center justify-between gap-2 border-b border-[#D9E2EC] bg-[#EAF2FB] px-4 py-2 text-[12px] text-[#102A43]">
      <span className="font-medium">Update available — offline cache ready</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex items-center gap-1 rounded-lg bg-[#102A43] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#17365D]"
      >
        <RefreshCw className="h-3 w-3" /> Refresh
      </button>
    </div>
  );
}

/* --- Responsive Daily-Use Shell --- */
export default function Shell({ children }: { children: ReactNode }) {
  const { role, quickExit, onboarded } = useAppState();
  const { isFullBleedMobile } = usePWAInstall();
  const reduce = useReducedMotion();

  const showBottomNav = (role === "user" && onboarded) || role === "worker";
  const isAdmin = role === "admin";

  // Full-bleed native PWA layout on mobile viewports (<768px) or standalone installed PWAs
  if (isFullBleedMobile && !isAdmin) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col bg-[#F8F9FA]">
        <PinLockOverlay />
        {quickExit ? (
          <QuickExitDecoy fullBleed />
        ) : (
          <>
            <UpdateAvailableBanner />
            <div className="flex-1">{children}</div>
            {showBottomNav && <BottomNavigation />}
          </>
        )}
      </div>
    );
  }

  // Wide desktop evaluator layout
  return (
    <div className="flex min-h-screen items-start justify-center gap-8 bg-[#EEF2F6] px-5 py-6 sm:px-8">
      <PinLockOverlay />
      <DesktopEvaluatorPanel />

      <div className="flex-1 max-w-[1120px]">
        {/* Tablet quick role bar when lg sidebar is hidden */}
        <div className="mb-4 flex items-center justify-between rounded-xl border border-[#D9E2EC] bg-white px-4 py-2 lg:hidden">
          <span className="font-display text-[14px] font-bold text-[#102A43]">{BRAND.name} Demo</span>
          <div className="flex gap-1.5">
            {(["user", "worker", "admin"] as Role[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold capitalize ${
                  role === r ? "bg-[#102A43] text-white" : "bg-[#F8F9FA] text-[#486581]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {quickExit ? (
            <motion.div key="decoy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-[28px] border border-[#D9E2EC] bg-[#F8F9FA] shadow-xl">
                <QuickExitDecoy fullBleed={false} />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={role || "none"}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              {isAdmin ? (
                <div className="w-full overflow-hidden rounded-2xl border border-[#D9E2EC] bg-white shadow-sm">
                  {children}
                </div>
              ) : (
                <div className="mx-auto flex min-h-[720px] max-h-[840px] w-full max-w-[420px] flex-col overflow-hidden rounded-[28px] border border-[#D9E2EC] bg-[#F8F9FA] shadow-xl">
                  <UpdateAvailableBanner />
                  <div className="flex-1 overflow-y-auto">{children}</div>
                  {showBottomNav && <BottomNavigation />}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
