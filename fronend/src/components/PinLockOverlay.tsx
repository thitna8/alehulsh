import { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { unlockApp, useAppState } from "../lib/store";
import { Button, Input } from "./kit";

export default function PinLockOverlay() {
  const { locked } = useAppState();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  if (!locked) return null;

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
      <form
        onSubmit={submit}
        className="w-full max-w-xs space-y-4 rounded-2xl border border-[#D9E2EC] bg-white p-6 text-center shadow-lg"
      >
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#EAF2FB] text-[#102A43]">
          <Lock className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-[18px] font-bold text-[#102A43]">Session Locked</h2>
          <p className="mt-1 text-[13px] text-[#486581]">Enter your PIN to continue.</p>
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
    </div>
  );
}
