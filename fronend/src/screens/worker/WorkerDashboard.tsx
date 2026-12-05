import { Power, ShieldCheck, Plus, CheckCircle2, Clock } from "lucide-react";
import {
  acceptWorkerRequest,
  declineWorkerRequest,
  seedWorkerRequests,
  setWorkerAvailable,
  setWorkerTab,
  useAppState,
} from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import { Button, Card, EmptyState, SectionTitle } from "../../components/kit";
import RequestCard from "../../components/RequestCard";
import { SimulatedBadge } from "../../components/StatusBadge";

export default function WorkerDashboard() {
  const { workerQueue, workerAvailable, workerPayouts } = useAppState();
  const pendingRequests = workerQueue.filter((r) => r.status === "pending");
  const activeRequest = workerQueue.find((r) => r.status === "accepted");
  const completedCount = workerQueue.filter((r) => r.status === "completed").length;
  const totalPaidOrApproved = workerPayouts
    .filter((p) => p.status === "Paid" || p.status === "Approved")
    .reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Worker Queue" subtitle="Assistance Worker Portal" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        {/* Verification + On-call header */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4F1] px-3 py-1 text-[12px] font-semibold text-[#1E7F74]">
                <ShieldCheck className="h-3.5 w-3.5" /> ID &amp; Training Verified
              </span>
              <SimulatedBadge />
            </div>

            <button
              type="button"
              onClick={() => setWorkerAvailable(!workerAvailable)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
                workerAvailable
                  ? "bg-[#E7F6EE] text-[#1B7A52]"
                  : "bg-[#EEF1F5] text-[#486581]"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {workerAvailable ? "On Call" : "Offline"}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#E4E7EC] pt-3 text-center">
            <div>
              <p className="font-display text-[18px] font-bold text-[#102A43]">{pendingRequests.length}</p>
              <p className="text-[11px] text-[#627D98]">Pending</p>
            </div>
            <div>
              <p className="font-display text-[18px] font-bold text-[#1E7F74]">{completedCount}</p>
              <p className="text-[11px] text-[#627D98]">Completed</p>
            </div>
            <div>
              <p className="font-display text-[18px] font-bold text-[#102A43]">{totalPaidOrApproved} ETB</p>
              <p className="text-[11px] text-[#627D98]">Sim. Earnings</p>
            </div>
          </div>
        </Card>

        {!workerAvailable && (
          <div className="rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] px-4 py-2.5 text-[13px] text-[#B45309]">
            You are currently offline — toggle On Call to receive simulated requests.
          </div>
        )}

        {activeRequest && (
          <Card className="flex items-center justify-between gap-3 border-[#1E7F74]/40 bg-[#E6F4F1]">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-[#1E7F74]" />
              <div>
                <p className="text-[13px] font-bold text-[#102A43]">Active Request: {activeRequest.id}</p>
                <p className="text-[12px] text-[#486581]">{activeRequest.area}</p>
              </div>
            </div>
            <Button variant="secondary" className="!min-h-[38px] !px-3 !text-[12px]" onClick={() => setWorkerTab("active")}>
              Open Active
            </Button>
          </Card>
        )}

        <div className="flex items-center justify-between">
          <SectionTitle kicker="Dispatch" title="Incoming Queue" />
          <Button
            variant="outline"
            onClick={seedWorkerRequests}
            className="!min-h-[36px] !px-3 !text-[12px]"
          >
            <Plus className="h-3.5 w-3.5" /> Simulate Request
          </Button>
        </div>

        {pendingRequests.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6" />}
            title="No pending requests"
            body="Stay on call or tap Simulate Request to test the 100 ETB reservation & dispatch workflow."
          />
        ) : (
          <ul className="space-y-3">
            {pendingRequests.map((req) => (
              <li key={req.id}>
                <RequestCard
                  req={req}
                  onAccept={acceptWorkerRequest}
                  onDecline={declineWorkerRequest}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
