import { useState } from "react";
import { LogIn, LogOut, Phone, ShieldAlert, ShieldCheck, UserCheck } from "lucide-react";
import { EMERGENCY_PHONE } from "../constants";
import {
  loginWithCredentials,
  loginWithSeededAccount,
  setScreen,
  signOutSession,
  triggerSOS,
  useAppState,
} from "../lib/store";
import { ApiClientError, getApiMode } from "../services/apiClient";
import { SEEDED_ACCOUNTS } from "../services/auth";
import AppHeader from "./AppHeader";
import { Button, Card, Input, StatusPill } from "./kit";

interface LoginProps {
  standaloneScreen?: boolean;
  onSuccess?: () => void;
}

export default function Login({ standaloneScreen = false, onSuccess }: LoginProps) {
  const { authSession } = useAppState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const apiMode = getApiMode();

  const handleFormSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await loginWithCredentials(email, password, apiMode === "live");
      setEmail("");
      setPassword("");
      onSuccess?.();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.message} (${err.code})`);
      } else {
        setError(err instanceof Error ? err.message : "Sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSeededTap = async (seedEmail: string) => {
    setError("");
    setLoading(true);
    try {
      await loginWithSeededAccount(seedEmail);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to switch account.");
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EAF2FB] text-[#17365D]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-[17px] font-bold text-[#102A43]">Account Sign-In</h2>
              <p className="text-[12px] text-[#486581]">
                Mode: <strong className="uppercase">{apiMode}</strong>{" "}
                {apiMode === "live" ? "(POST /api/auth/signin)" : "(Local demo fallback)"}
              </p>
            </div>
          </div>
          {authSession && (
            <StatusPill
              status={authSession.verified ? "verified" : "active"}
              label={authSession.isDemo ? "Demo Session" : "Live Token"}
            />
          )}
        </div>

        {/* Current Signed-In Session */}
        {authSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E7F74]/30 bg-[#E6F4F1] px-3.5 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#102A43]">
                <UserCheck className="h-4 w-4 text-[#1E7F74]" />
                {authSession.name} ({authSession.backendRole})
              </p>
              <p className="truncate text-[12px] text-[#486581]">
                {authSession.email} · {authSession.verified ? "Verified" : "Unverified"}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="!min-h-[36px] !px-3 !text-[12px]"
              onClick={() => void signOutSession()}
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </Button>
          </div>
        )}

        {/* Email / Password Form */}
        <form onSubmit={(e) => void handleFormSignIn(e)} className="space-y-3">
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            placeholder="woman@alehulish.test"
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            placeholder="••••••••"
            autoComplete="current-password"
          />

          {error && (
            <p className="rounded-xl border border-[#D92D20]/30 bg-[#FEF3F2] px-3 py-2 text-[12px] font-medium text-[#D92D20]">
              {error}
            </p>
          )}

          <Button type="submit" full disabled={loading || !email.trim() || !password}>
            <LogIn className="h-4 w-4" /> {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>

        {/* 1-Tap Seeded Demo Accounts */}
        <div className="space-y-2 border-t border-[#E4E7EC] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#627D98]">
            1-Tap Seeded Demo Accounts (Test1234!)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SEEDED_ACCOUNTS.map((acc) => {
              const active = authSession?.email === acc.email;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSeededTap(acc.email)}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-[#1E7F74] bg-[#E6F4F1]"
                      : "border-[#D9E2EC] bg-[#F8F9FA] hover:bg-[#EAF2FB]"
                  }`}
                >
                  <span className="text-[12px] font-bold text-[#102A43]">{acc.label}</span>
                  <span className="truncate text-[11px] text-[#486581]">{acc.email}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Rule #1 & #2: SOS and Emergency Calls ALWAYS available without logging in */}
      <Card className="space-y-2.5 border-[#D92D20]/25 bg-[#FEF3F2]/60">
        <p className="text-[12px] font-bold text-[#102A43]">
          No login required for emergencies
        </p>
        <p className="text-[12px] text-[#486581]">
          You can trigger SOS or dial {EMERGENCY_PHONE} immediately without signing in.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="emergency"
            onClick={() => void triggerSOS("manual")}
            className="!min-h-[42px] !text-[13px]"
          >
            <ShieldAlert className="h-4 w-4" /> Trigger SOS
          </Button>
          <a
            href={`tel:${EMERGENCY_PHONE}`}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D9E2EC] bg-white px-3 text-[13px] font-semibold text-[#D92D20] hover:bg-white/80"
          >
            <Phone className="h-4 w-4" /> Call {EMERGENCY_PHONE}
          </a>
        </div>
        {standaloneScreen && (
          <Button variant="ghost" full onClick={() => setScreen("home")} className="!min-h-[38px] !text-[12px]">
            Continue to Home without signing in
          </Button>
        )}
      </Card>
    </div>
  );

  if (!standaloneScreen) return content;

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Sign In" subtitle="Optional account session" />
      <div className="px-4 py-5 sm:px-5">{content}</div>
    </div>
  );
}
