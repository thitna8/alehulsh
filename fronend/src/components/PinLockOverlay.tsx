import { useState } from "react";
import { Lock, Phone, ShieldAlert, ShieldCheck } from "lucide-react";
import { EMERGENCY_PHONE } from "../constants";
import { triggerSOS, unlockApp, useAppState } from "../lib/store";
import { Button, Input } from "./kit";

export default function PinLockOverlay() {
  const { locked, role, screen, sosRequest } = useAppState();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  // Rule #1 & #2: Never block an active SOS flow (e.g. /?action=sos) behind App Lock PIN
  const sosBypassActive =
    role === "user" &&
    screen === "request-status" &&
    Boolean(sosRequest) &&
    !["idle", "cancelled", "completed"].includes(sosRequest!.status);

  if (!locked || sosBypassActive) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockApp(pin)) {
      setPin("");
      setError("");
    } else {
      setError("Incorrect PIN. Please try again.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#F8F9FA] p-6"
      role="dialog"
      aria-modal="true"
      aria-label="App Locked"
    >
      <div className="w-full max-w-xs space-y-4">
        <form
          onSubmit={submit}
          className="space-y-4 rounded-2xl border border-[#D9E2EC] bg-white p-6 text-center shadow-lg"
        >
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#EAF2FB] text-[#102A43]">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-[18px] font-bold text-[#102A43]">Session Locked</h2>
            <p className="mt-1 text-[13px] text-[#486581]">Enter your PIN to unlock private notes and settings.</p>
          </div>

          <Input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError("");
            }}
            placeholder="Enter PIN"
            error={error}
            aria-label="App lock PIN"
          />

          <Button type="submit" full>
            <ShieldCheck className="h-4 w-4" /> Unlock
          </Button>
        </form>

        {/* Emergency SOS and 991 always reachable even while PIN locked */}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="emergency" onClick={() => void triggerSOS("shortcut")} className="!min-h-[44px] !text-[13px]">
            <ShieldAlert className="h-4 w-4" /> SOS
          </Button>
          <a
            href={`tel:${EMERGENCY_PHONE}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D9E2EC] bg-white px-3 text-[13px] font-semibold text-[#D92D20] hover:bg-[#FEF3F2]"
          >
            <Phone className="h-4 w-4" /> Call {EMERGENCY_PHONE}
          </a>
        </div>
      </div>
    </div>
  );
}
