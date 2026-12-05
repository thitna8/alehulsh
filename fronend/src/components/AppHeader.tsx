import { useState } from "react";
import { Lock, LogOut, Mic, WifiOff, Globe } from "lucide-react";
import { BRAND } from "../constants";
import { getLabels } from "../data/i18n";
import { lockApp, setLanguage, setQuickExit, setupAppPin, useAppState } from "../lib/store";
import { BrandMark, Button, ConfirmDialog, Input } from "./kit";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
}

export default function AppHeader({ title, subtitle }: AppHeaderProps) {
  const { language, settings, voiceGuard, hasPin } = useAppState();
  const labels = getLabels(language);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [pinError, setPinError] = useState("");

  const handleLock = () => {
    if (hasPin) {
      lockApp();
    } else {
      setPinError("");
      setNewPin("");
      setPinModalOpen(true);
    }
  };

  const saveAndLock = () => {
    try {
      setupAppPin(newPin);
      lockApp();
      setPinModalOpen(false);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Enter 4–12 digits.");
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#D9E2EC] bg-white/95 px-4 py-3 pt-safe backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size={30} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-display text-[15px] font-bold text-[#102A43]">
                {title || (settings.discreetMode ? "Daily Planner" : BRAND.name)}
              </p>
              {voiceGuard.armed && (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-[#E6F4F1] px-2 py-0.5 text-[11px] font-semibold text-[#1E7F74]"
                  title="Voice Guard armed"
                >
                  <Mic className="h-3 w-3" /> Armed
                </span>
              )}
              {settings.offline && (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-[#FBF3DF] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]"
                  title="Offline mode"
                >
                  <WifiOff className="h-3 w-3" />
                </span>
              )}
            </div>
            <p className="truncate text-[12px] text-[#486581]">
              {subtitle || (settings.discreetMode ? "Personal notes & calendar" : `${BRAND.amharic} · ${BRAND.city}`)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLanguage(language === "en" ? "am" : "en")}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D9E2EC] bg-[#F8F9FA] px-2.5 text-[12px] font-semibold text-[#102A43] hover:bg-[#EAF2FB]"
            aria-label="Toggle language"
          >
            <Globe className="h-3.5 w-3.5 text-[#1E7F74]" />
            {labels.langToggle}
          </button>

          <button
            type="button"
            onClick={handleLock}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D9E2EC] bg-white px-2.5 text-[12px] font-semibold text-[#102A43] hover:bg-[#EAF2FB]"
            aria-label={labels.lockBtn}
            title="Lock app with PIN"
          >
            <Lock className="h-3.5 w-3.5 text-[#102A43]" />
            <span className="hidden xs:inline">{labels.lockBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickExit(true)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#102A43] px-2.5 text-[12px] font-semibold text-white hover:bg-[#17365D]"
            aria-label={labels.quickExitBtn}
            title="Instantly switch to neutral decoy screen"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{labels.quickExitBtn}</span>
          </button>
        </div>
      </header>

      <ConfirmDialog
        open={pinModalOpen}
        title="Set App Lock PIN"
        body={
          <div className="space-y-3">
            <p className="text-[13px] text-[#486581]">
              Create a 4–12 digit PIN to lock Alehulish on this device. You can change or remove it anytime in Account settings.
            </p>
            <Input
              label="New PIN (4–12 digits)"
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => {
                setNewPin(e.target.value);
                setPinError("");
              }}
              placeholder="e.g. 2468"
              error={pinError}
            />
          </div>
        }
        confirmLabel="Save & Lock"
        onConfirm={saveAndLock}
        onCancel={() => setPinModalOpen(false)}
      />
    </>
  );
}
