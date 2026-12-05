import { useState } from "react";
import {
  UserCircle,
  CreditCard,
  Crown,
  Lock,
  Bell,
  Trash2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { PRICES, REGISTRATION_FEE, BRAND } from "../../constants";
import {
  clearAllHistory,
  deleteAppPin,
  lockApp,
  logoutDemoUser,
  registerProfile,
  setRole,
  setSettings,
  setVoiceGuard,
  setupAppPin,
  subscribePlan,
  useAppState,
} from "../../lib/store";
import { DISCREET_PWA_ICON_LIMITATION, formatNotificationPreview } from "../../services/discretion";
import { evaluateEligibility } from "../../services/payments";
import { VOICE_LANGUAGE_LABELS } from "../../services/voiceTrigger";
import type { PlanType, Role, VoiceLanguage } from "../../types";
import AppHeader from "../../components/AppHeader";
import InstallPWABanner from "../../components/InstallPWABanner";
import Login from "../../components/Login";
import { Button, Card, ConfirmDialog, Input, SectionTitle, StatusPill } from "../../components/kit";
import { SimulatedBadge } from "../../components/StatusBadge";

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-[#D9E2EC] bg-white px-4 py-3">
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-[#102A43]">{label}</span>
        {description && <span className="block text-[12px] text-[#486581]">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-[#1E7F74]" : "bg-[#D9E2EC]"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`} />
      </button>
    </label>
  );
}

export default function AccountScreen() {
  const { profile, subscription, settings, voiceGuard, hasPin, authSession } = useAppState();
  const [loginOpen, setLoginOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(profile?.name || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [payOpen, setPayOpen] = useState<PlanType | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [clearConfirm, setClearConfirm] = useState(false);

  const eligibility = evaluateEligibility(subscription, Boolean(profile?.registered));
  const notifPreview = formatNotificationPreview(settings.neutralNotifications, "checkin");

  const saveProfile = () => {
    if (name.trim() && phone.trim()) {
      registerProfile(name.trim(), phone.trim());
      setEditOpen(false);
    }
  };

  const confirmSubscribe = () => {
    if (payOpen) subscribePlan(payOpen);
    setPayOpen(null);
  };

  const savePin = () => {
    try {
      setupAppPin(pinInput);
      setPinInput("");
      setPinError("");
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Enter 4–12 digits.");
    }
  };

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Account & Privacy" subtitle="Simulated billing & discretion" />

      <div className="flex flex-col gap-5 px-4 py-5 sm:px-5">
        {/* Session / Sign-In */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <SectionTitle kicker="Session" title="Sign In & Role Access" />
            <Button
              variant="outline"
              className="!min-h-[34px] !px-3 !text-[12px]"
              onClick={() => setLoginOpen(!loginOpen)}
            >
              {loginOpen ? "Hide Sign-In" : authSession ? "Switch Account" : "Sign In"}
            </Button>
          </div>
          {!loginOpen && (
            <Card className="flex items-center justify-between gap-3 !py-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#102A43]">
                  {authSession ? `${authSession.name} (${authSession.backendRole})` : "Guest / Unauthenticated"}
                </p>
                <p className="truncate text-[12px] text-[#486581]">
                  {authSession ? authSession.email : "SOS & Support work without logging in"}
                </p>
              </div>
              <StatusPill
                status={authSession ? "active" : "inactive"}
                label={authSession ? (authSession.isDemo ? "Demo" : "Live") : "Guest"}
              />
            </Card>
          )}
          {loginOpen && <Login onSuccess={() => setLoginOpen(false)} />}
        </section>

        {/* Profile */}
        <section className="space-y-2.5">
          <SectionTitle kicker="Your Details" title="Profile" />
          <Card className="flex items-center gap-3">
            <UserCircle className="h-11 w-11 shrink-0 text-[#102A43]" />
            <div className="min-w-0 flex-1">
              {profile ? (
                <>
                  <p className="truncate text-[15px] font-semibold text-[#102A43]">{profile.name}</p>
                  <p className="truncate text-[13px] text-[#486581]">{profile.phone}</p>
                </>
              ) : (
                <p className="text-[13px] text-[#486581]">Not registered — SOS, Support, and Learn still work.</p>
              )}
            </div>
            <Button
              variant="outline"
              className="!min-h-[38px] !px-3 !text-[12px]"
              onClick={() => {
                setName(profile?.name || "");
                setPhone(profile?.phone || "");
                setEditOpen(true);
              }}
            >
              {profile ? "Edit" : `Register (${REGISTRATION_FEE} ETB)`}
            </Button>
          </Card>
        </section>

        {/* Subscription & Required Disclaimer */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <SectionTitle kicker="Optional Support Plan" title="Subscription & Eligibility" />
            <SimulatedBadge label="Simulated" />
          </div>
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[14px] font-semibold text-[#102A43]">
                <Crown className="h-4 w-4 text-[#B45309]" /> Current Plan
              </span>
              <StatusPill
                status={subscription.plan === "none" ? "cancelled" : "active"}
                label={subscription.plan === "none" ? "Free Tier" : PRICES[subscription.plan].label}
              />
            </div>

            <div className="rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] p-3 text-[12px] leading-relaxed text-[#102A43]">
              <p className="font-bold text-[#B45309]">
                A helper and payment are not guaranteed. Coverage depends on available funds.
              </p>
            </div>

            <div className="rounded-xl bg-[#E6F4F1] p-3 text-[12px] leading-relaxed text-[#102A43]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#1E7F74]">Coverage Eligibility</p>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#102A43]">
                  {eligibility.inGracePeriod ? "Grace Period Active (7d Demo)" : eligibility.isPriorityEligible ? "Active Coverage" : "Free Tier"}
                </span>
              </div>
              <p className="mt-1 font-medium text-[#102A43]">{eligibility.statusLabel}</p>
              <p className="mt-1 text-[#486581]">{eligibility.sosAlwaysFreeNotice}</p>
            </div>

            <div className="grid gap-2">
              {(["monthly", "quarterly"] as PlanType[]).map((plan) => (
                <Button
                  key={plan}
                  variant={subscription.plan === plan ? "secondary" : "outline"}
                  full
                  onClick={() => setPayOpen(plan)}
                >
                  <CreditCard className="h-4 w-4" /> {plan === "monthly" ? "Monthly" : "Quarterly"} — {PRICES[plan].label} (Simulated Demo)
                </Button>
              ))}
              {subscription.plan !== "none" && (
                <Button variant="ghost" full onClick={() => setPayOpen("none")}>
                  Cancel Subscription
                </Button>
              )}
            </div>
          </Card>
        </section>

        {/* Payment history */}
        {subscription.payments.length > 0 && (
          <section className="space-y-2">
            <SectionTitle kicker="Billing (Simulated)" title="Payment History" />
            <Card className="overflow-hidden !p-0">
              <ul className="divide-y divide-[#E4E7EC]">
                {subscription.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[#102A43]">{p.description}</p>
                      <p className="text-[12px] text-[#627D98]">{p.date}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[14px] font-bold text-[#102A43]">{p.amount} ETB</p>
                      <StatusPill status={p.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        )}

        {/* Privacy, PIN Lock, Neutral Notifications */}
        <section className="space-y-2.5">
          <SectionTitle kicker="Privacy & Discretion" title="App Lock & Notifications" />
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-[#102A43]">
                <Lock className="h-4 w-4 text-[#1E7F74]" /> App Lock PIN
              </p>
              <StatusPill status={hasPin ? "active" : "inactive"} label={hasPin ? "PIN Set" : "No PIN"} />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError("");
                  }}
                  placeholder="4–12 digit PIN"
                  error={pinError}
                  className="!min-h-[42px]"
                />
              </div>
              <Button onClick={savePin} disabled={!pinInput.trim()} className="!min-h-[42px] !px-4 !text-[13px]">
                {hasPin ? "Update" : "Set PIN"}
              </Button>
            </div>
            {hasPin && (
              <div className="flex gap-2">
                <Button variant="outline" full onClick={() => lockApp()} className="!min-h-[40px] !text-[13px]">
                  Lock Now
                </Button>
                <Button variant="ghost" full onClick={() => deleteAppPin()} className="!min-h-[40px] !text-[13px] !text-[#D92D20]">
                  Remove PIN
                </Button>
              </div>
            )}
          </Card>

          <Toggle
            label="Neutral notifications"
            description="Disguises alerts as calendar/reading reminders"
            checked={settings.neutralNotifications}
            onChange={(v) => setSettings({ neutralNotifications: v })}
          />
          <Card className="bg-[#F8F9FA] !py-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#627D98]">
              <Bell className="h-3.5 w-3.5" /> Notification Preview
            </p>
            <p className="mt-1 text-[13px] font-semibold text-[#102A43]">{notifPreview.title}</p>
            <p className="text-[12px] text-[#486581]">{notifPreview.body}</p>
          </Card>

          <Toggle
            label="Discreet mode"
            description="Shows 'Daily Notes & Weather' in the browser tab and neutral header"
            checked={settings.discreetMode}
            onChange={(v) => setSettings({ discreetMode: v })}
          />
          <p className="rounded-xl border border-[#D9E2EC] bg-[#EAF2FB]/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#486581]">
            {DISCREET_PWA_ICON_LIMITATION}
          </p>
          <InstallPWABanner variant="account" />
          <Toggle
            label="Keep screen awake in Voice Guard"
            description="Uses Wake Lock API during active commute mode"
            checked={voiceGuard.wakeLockEnabled}
            onChange={(v) => setVoiceGuard({ wakeLockEnabled: v })}
          />
          <Card className="space-y-2.5">
            <p className="text-[13px] font-bold text-[#102A43]">Voice Guard Preferences</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[12px] font-semibold text-[#486581]">Default Language</span>
                <select
                  value={voiceGuard.language}
                  onChange={(e) => setVoiceGuard({ language: e.target.value as VoiceLanguage })}
                  className="min-h-[40px] w-full rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] px-3 text-[13px] text-[#102A43]"
                >
                  {(Object.keys(VOICE_LANGUAGE_LABELS) as VoiceLanguage[]).map((lang) => (
                    <option key={lang} value={lang}>
                      {VOICE_LANGUAGE_LABELS[lang]}
                    </option>
                  ))}
                </select>
              </label>
              <Input
                label="Custom Wake Phrase"
                value={voiceGuard.customPhrase}
                onChange={(e) => setVoiceGuard({ customPhrase: e.target.value })}
                placeholder='e.g. "check the door"'
                className="!min-h-[40px] !text-[13px]"
              />
            </div>
          </Card>
          <Toggle
            label="5-second SOS cancel countdown"
            description="Gives 5s to cancel accidental taps (turn off for instant dispatch)"
            checked={settings.sosConfirmMode === "countdown_5s"}
            onChange={(v) => setSettings({ sosConfirmMode: v ? "countdown_5s" : "quick_confirm" })}
          />
          <Toggle
            label="Location sharing"
            description="Approximate area during SOS search; exact pin only on worker accept"
            checked={settings.locationSharing}
            onChange={(v) => setSettings({ locationSharing: v })}
          />
        </section>

        {/* Demo Toggles & Data Reset */}
        <section className="space-y-2.5">
          <SectionTitle kicker="Demo Controls" title="Testing & Data Cleanup" />
          <Toggle
            label="Simulate offline mode"
            description="Shows offline banner and tests offline support/lessons"
            checked={settings.offline}
            onChange={(v) => setSettings({ offline: v })}
          />
          <Toggle
            label="Demo: no workers available"
            description="Tests the 45s timeout fallback to 991 & Support Hub"
            checked={settings.noWorkersDemo}
            onChange={(v) => setSettings({ noWorkersDemo: v })}
          />

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="outline" onClick={() => setClearConfirm(true)} className="!text-[13px] !text-[#D92D20]">
              <Trash2 className="h-4 w-4" /> Clear History
            </Button>
            <Button variant="ghost" onClick={logoutDemoUser} className="!text-[13px]">
              <LogOut className="h-4 w-4" /> Log Out Demo
            </Button>
          </div>

          <Card className="space-y-2">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#627D98]">Switch Demo Role</p>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: "user", label: "Woman" },
                { id: "worker", label: "Worker" },
                { id: "admin", label: "Admin" },
              ] as { id: Role; label: string }[]).map((r) => (
                <Button
                  key={r.id}
                  variant={r.id === "user" ? "primary" : "outline"}
                  onClick={() => setRole(r.id)}
                  className="!min-h-[38px] !px-2 !text-[12px]"
                >
                  {r.label}
                </Button>
              ))}
            </div>
          </Card>
        </section>

        <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-[#627D98]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#1E7F74]" />
          {BRAND.name} · Local PWA prototype
        </p>
      </div>

      {/* Register / Edit Profile */}
      <ConfirmDialog
        open={editOpen}
        title={profile ? "Update Profile" : "Register Account"}
        body={
          <div className="space-y-3">
            <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            <Input label="Phone Number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+251 9XX XXX XXX" />
            {!profile?.registered && (
              <p className="text-[12px] text-[#486581]">
                Simulated one-time {REGISTRATION_FEE} ETB registration fee. SOS is always free regardless.
              </p>
            )}
          </div>
        }
        confirmLabel={profile ? "Save" : "Register (Simulated)"}
        onConfirm={saveProfile}
        onCancel={() => setEditOpen(false)}
      />

      {/* Subscribe Confirm */}
      <ConfirmDialog
        open={!!payOpen}
        title={payOpen === "none" ? "Cancel subscription?" : `Subscribe ${payOpen === "monthly" ? "Monthly" : "Quarterly"}?`}
        body={
          payOpen === "none"
            ? "You keep 100% free SOS, Support Hub, and Learn access."
            : `Simulated payment (${payOpen ? PRICES[payOpen].label : ""}). Includes 100 ETB worker assistance reservation rule.`
        }
        confirmLabel={payOpen === "none" ? "Cancel Plan" : "Confirm (Simulated)"}
        onConfirm={confirmSubscribe}
        onCancel={() => setPayOpen(null)}
      />

      {/* Clear History Confirm */}
      <ConfirmDialog
        open={clearConfirm}
        title="Clear all local history?"
        body="Removes contacts, private notes, PIN lock, coach messages, and payment logs from this browser."
        confirmLabel="Clear Everything"
        danger
        onConfirm={() => {
          clearAllHistory();
          setClearConfirm(false);
        }}
        onCancel={() => setClearConfirm(false)}
      />
    </div>
  );
}
