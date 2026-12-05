import { Inbox, Plus, ShieldCheck } from "lucide-react";
import {
  acceptWorkerRequest,
  declineWorkerRequest,
  seedWorkerRequests,
  useAppState,
} from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import { Button, Card, EmptyState, SectionTitle } from "../../components/kit";
import RequestCard from "../../components/RequestCard";

export default function IncomingRequestScreen() {
  const { workerQueue, workerAvailable } = useAppState();
  const pending = workerQueue.filter((r) => r.status === "pending");

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Incoming Requests" subtitle="Binary reservation status only" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <SectionTitle kicker="Nearby Queue" title="Pending Offers" />
          <Button
            variant="outline"
            onClick={seedWorkerRequests}
            className="!min-h-[38px] !px-3 !text-[12px]"
          >
            <Plus className="h-3.5 w-3.5" /> Simulate incoming request
          </Button>
        </div>

        {/* Rule #9 Privacy Notice */}
        <Card className="border-[#D9E2EC] bg-[#EAF2FB]/60 !py-3">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#102A43]">
            <ShieldCheck className="h-4 w-4 text-[#1E7F74]" /> Rule #9 Privacy &amp; Neutrality
          </p>
          <p className="mt-0.5 text-[12px] text-[#486581]">
            Only Request ID, simulated distance, time, and the binary payment reservation badge are shown. Exact location unlocks only after you accept.
          </p>
        </Card>

        {!workerAvailable && (
          <div className="rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] px-3.5 py-2.5 text-[12px] text-[#B45309]">
            Status is Offline — switch to On Call on Dashboard to receive live dispatches.
          </div>
        )}

        {pending.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title="No incoming requests"
            body='Tap "Simulate incoming request" above to preview Reserved (100 ETB) and Not Reserved requests.'
          />
        ) : (
          <ul className="space-y-3">
            {pending.map((req) => (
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
