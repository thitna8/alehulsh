import { Home, Users, HeartHandshake, BookOpen, UserCircle, ClipboardList, Navigation, Wallet, ShieldCheck } from "lucide-react";
import { NAV_ITEMS, WORKER_NAV_ITEMS } from "../constants";
import { getLabels } from "../data/i18n";
import { setScreen, setWorkerTab, useAppState } from "../lib/store";
import type { Screen, WorkerTab } from "../types";

export default function BottomNavigation() {
  const { role, screen, workerTab, language } = useAppState();
  const labels = getLabels(language);

  if (role === "worker") {
    const iconForWorker = (tab: WorkerTab) => {
      switch (tab) {
        case "queue":
          return ClipboardList;
        case "active":
          return Navigation;
        case "earnings":
          return Wallet;
        case "profile":
          return ShieldCheck;
      }
    };

    return (
      <nav
        className="sticky bottom-0 z-20 flex border-t border-[#D9E2EC] bg-white pb-safe"
        aria-label="Worker navigation"
      >
        {WORKER_NAV_ITEMS.map((item) => {
          const active = workerTab === item.tab;
          const Icon = iconForWorker(item.tab);
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => setWorkerTab(item.tab)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] transition-colors ${
                active ? "text-[#102A43]" : "text-[#627D98] hover:text-[#102A43]"
              }`}
              aria-current={active ? "page" : undefined}
            >
              <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : "stroke-[1.9]"}`} />
              <span className={`text-[11px] ${active ? "font-bold" : "font-medium"}`}>{item.label}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  // Woman / User bottom tabs: Home · Contacts · Support · Learn · Account
  const iconForUser = (s: Screen) => {
    switch (s) {
      case "home":
        return Home;
      case "contacts":
        return Users;
      case "support":
        return HeartHandshake;
      case "learn":
        return BookOpen;
      default:
        return UserCircle;
    }
  };

  return (
    <nav
      className="sticky bottom-0 z-20 flex border-t border-[#D9E2EC] bg-white pb-safe"
      aria-label="Main navigation"
    >
      {NAV_ITEMS.map((item) => {
        const active = screen === item.screen || (item.screen === "home" && (screen === "request-status" || screen === "coach"));
        const Icon = iconForUser(item.screen);
        const label = labels[item.labelKey] || item.fallback;
        return (
          <button
            key={item.screen}
            type="button"
            onClick={() => setScreen(item.screen)}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] transition-colors ${
              active ? "text-[#102A43]" : "text-[#627D98] hover:text-[#102A43]"
            }`}
            aria-current={active ? "page" : undefined}
          >
            <Icon className={`h-5 w-5 ${active ? "stroke-[2.4] text-[#1E7F74]" : "stroke-[1.9]"}`} />
            <span className={`text-[11px] ${active ? "font-bold text-[#102A43]" : "font-medium"}`}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
