import { useState } from "react";
import { Power, ShieldCheck, Clock, ArrowRight, Wallet, Bell } from "lucide-react";
import {
  setRole,
  setScreen,
  setWorkerAvailable,
  setWorkerTab,
  signOutSession,
  useAppState,
} from "../../lib/store";
import { isLiveApiEnabled } from "../../services/apiClient";
import { registerWebPushDevice } from "../../services/requests";
import type { Role } from "../../types";
import AppHeader from "../../components/AppHeader";
import { Button, Card, EmptyState, SectionTitle } from "../../components/kit";
import RequestCard from "../../components/RequestCard";
import { SimulatedBadge, StatusBadge } from "../../components/StatusBadge";

export default function WorkerDashboard() {
  const { workerQueue, workerAvailable, workerPayouts, adminWorkers } = useAppState();
  const [verificationFilter, setVerificationFilter] = useState<"Verified" | "Pending Review">("Verified");
  const [pushRegisteredMsg, setPushRegisteredMsg] = useState("");

  const handleRegisterPush = async () => {
    if (!isLiveApiEnabled()) {
      setPushRegisteredMsg("Web push token prepared locally (Demo mode)");
      return;
    }
    try {
      const res = await registerWebPushDevice();
      setPushRegisteredMsg(`Registered (${res.platform}) for worker offer alerts`);
    } catch {
      setPushRegisteredMsg("Sign in with a live account to register push device");
    }
  };

  const demoWorker = adminWorkers[0];
  const effectiveVerification =
    demoWorker?.verified && verificationFilter === "Verified" ? "Verified" : "Pending Review";

  const pendingRequests = workerQueue.filter((r) => r.status === "pending");
  const activeRequest = workerQueue.find((r) => r.status === "accepted");
  const completedHistory = workerQueue.filter(
    (r) => r.status === "completed" || r.status === "safety_cancelled"
  );
  const weeklyPayoutTotal = workerPayouts
    .filter((p) => p.status === "Paid" || p.status === "Approved" || p.status === "Reserved")
    .reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Worker Dashboard" subtitle="Assistance Worker Portal" />

      <div className="flex flex-col gap-5 px-4 py-5 sm:px-5">
        {/* Availability Toggle + Verification Status Badge */}
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setVerificationFilter(effectiveVerification === "Verified" ? "Pending Review" : "Verified")
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                  effectiveVerification === "Verified"
                    ? "bg-[#E6F4F1] text-[#1E7F74]"
                    : "bg-[#FBF3DF] text-[#B45309]"
                }`}
                title="Tap to preview Verified vs Pending Review badge"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {effectiveVerification}
              </button>
              <SimulatedBadge />
            </div>

            <button
              type="button"
              onClick={() => setWorkerAvailable(!workerAvailable)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                workerAvailable
                  ? "bg-[#E7F6EE] text-[#1B7A52]"
                  : "bg-[#EEF1F5] text-[#486581]"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {workerAvailable ? "On Call" : "Offline"}
            </button>
          </div>

          {/* Today's Summary */}
          <div className="grid grid-cols-3 gap-2 border-t border-[#E4E7EC] pt-3 text-center">
            <div>
              <p className="font-display text-[18px] font-bold text-[#102A43]">{pendingRequests.length}</p>
              <p className="text-[11px] text-[#627D98]">Incoming</p>
            </div>
            <div>
              <p className="font-display text-[18px] font-bold text-[#1E7F74]">
                {completedHistory.length}
              </p>
              <p className="text-[11px] text-[#627D98]">Completed Today</p>
            </div>
            <div>
              <p className="font-display text-[18px] font-bold text-[#102A43]">
                {activeRequest ? "1" : "0"}
              </p>
              <p className="text-[11px] text-[#627D98]">Active</p>
            </div>
          </div>
        </Card>

        {!workerAvailable && (
          <div className="rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] px-4 py-2.5 text-[13px] text-[#B45309]">
            You are Offline — toggle On Call to receive incoming SOS alerts.
          </div>
        )}

        {/* Active Request Quick Banner */}
        {activeRequest && (
          <Card className="flex items-center justify-between gap-3 border-[#1E7F74]/40 bg-[#E6F4F1]">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-[#1E7F74]" />
              <div>
                <p className="text-[13px] font-bold text-[#102A43]">Active: {activeRequest.id}</p>
                <p className="text-[12px] text-[#486581]">{activeRequest.area}</p>
              </div>
            </div>
            <Button variant="secondary" className="!min-h-[38px] !px-3 !text-[12px]" onClick={() => setWorkerTab("active")}>
              Open Active
            </Button>
          </Card>
        )}

        {/* Incoming Alert Preview */}
        <Card className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-bold text-[#102A43]">
              {pendingRequests.length > 0
                ? `${pendingRequests.length} incoming request(s) waiting`
                : "No pending incoming requests"}
            </p>
            <p className="text-[12px] text-[#486581]">
              View binary payment reservation status &amp; accept/decline.
            </p>
          </div>
          <Button variant="outline" className="!min-h-[38px] !px-3 !text-[12px]" onClick={() => setWorkerTab("incoming")}>
            Incoming <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Card>

        {/* Weekly Payout Preview */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <SectionTitle kicker="Simulated Summary" title="Weekly Payout Preview" />
            <button
              type="button"
              onClick={() => setWorkerTab("earnings")}
              className="text-[13px] font-semibold text-[#1E7F74] hover:underline"
            >
              Full breakdown
            </button>
          </div>
          <Card className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#EAF2FB] text-[#102A43]">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-[18px] font-bold text-[#102A43]">
                  {weeklyPayoutTotal} ETB
                </p>
                <p className="text-[12px] text-[#486581]">Reserved, Approved &amp; Paid (Simulated)</p>
              </div>
            </div>
            <StatusBadge status={workerPayouts[0]?.status || "Reserved"} />
          </Card>
        </section>

        {/* Completed Assistance History */}
        <section className="space-y-2.5">
          <SectionTitle kicker="Recent Activity" title="Completed Assistance History" />
          {completedHistory.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="No completed requests yet"
              body="Completed assistance and safety-cancelled logs will appear here."
            />
          ) : (
            <ul className="space-y-2.5">
              {completedHistory.map((req) => (
                <li key={req.id}>
                  <RequestCard req={req} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick Mobile Role Switcher & Push Device */}
        <Card className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#102A43]">
              <Bell className="h-3.5 w-3.5 text-[#1E7F74]" /> Web Push Alerts
            </span>
            <Button
              variant="outline"
              className="!min-h-[32px] !px-2.5 !text-[11px]"
              onClick={() => void handleRegisterPush()}
            >
              Register Device
            </Button>
          </div>
          {pushRegisteredMsg && <p className="text-[11px] text-[#1E7F74]">{pushRegisteredMsg}</p>}
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#627D98]">Switch Role / Account</p>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRole("user");
                  setScreen("login");
                }}
                className="text-[12px] font-semibold text-[#1E7F74] hover:underline"
              >
                Sign In
              </button>
              <span className="text-[#D9E2EC]">·</span>
              <button
                type="button"
                onClick={() => void signOutSession()}
                className="text-[12px] font-semibold text-[#D92D20] hover:underline"
              >
                Sign Out
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: "user", label: "Woman" },
              { id: "worker", label: "Worker" },
              { id: "admin", label: "Admin" },
            ] as { id: Role; label: string }[]).map((r) => (
              <Button
                key={r.id}
                variant={r.id === "worker" ? "primary" : "outline"}
                onClick={() => setRole(r.id)}
                className="!min-h-[38px] !px-2 !text-[12px]"
              >
                {r.label}
              </Button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
