import { Navigation, Phone, ShieldAlert } from "lucide-react";
import { EMERGENCY_PHONE } from "../../constants";
import {
  confirmArrival,
  safetyCancelWorkerRequest,
  setWorkerTab,
  submitCompletion,
  useAppState,
} from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import EmergencyMap from "../../components/EmergencyMap";
import { Button, Card, EmptyState, SectionTitle } from "../../components/kit";
import RequestCard from "../../components/RequestCard";

export default function ActiveRequestScreen() {
  const { workerQueue } = useAppState();
  const active = workerQueue.find((r) => r.status === "accepted");
  const recentHistory = workerQueue.filter((r) => r.status === "completed" || r.status === "safety_cancelled");

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Active Request" subtitle="Exact pin unlocked only after accept" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        {active ? (
          <>
            <div className="flex items-start gap-2.5 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#486581]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <span>
                <strong className="text-[#102A43]">Safety First:</strong> Meet in lit public spaces when possible. If you observe weapons or extreme danger, do not engage alone — use Safety Cancel and call 991.
              </span>
            </div>

            <EmergencyMap
              precise={true}
              area={active.area}
              address={active.address}
              lat={active.lat}
              lng={active.lng}
            />

            <RequestCard
              req={active}
              onConfirmArrival={confirmArrival}
              onSubmitCompletion={submitCompletion}
              onSafetyCancel={safetyCancelWorkerRequest}
            />

            <a
              href={`tel:${EMERGENCY_PHONE}`}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D9E2EC] bg-white px-4 text-[14px] font-semibold text-[#D92D20] hover:bg-[#FEF3F2]"
            >
              <Phone className="h-4 w-4" /> Call Emergency Police ({EMERGENCY_PHONE})
            </a>
          </>
        ) : (
          <EmptyState
            icon={<Navigation className="h-6 w-6" />}
            title="No active request"
            body="Accept an incoming request from your Queue tab to unlock exact location and arrival controls."
          />
        )}

        {!active && (
          <Button variant="outline" full onClick={() => setWorkerTab("queue")}>
            Go to Queue
          </Button>
        )}

        {recentHistory.length > 0 && (
          <section className="space-y-2.5 pt-2">
            <SectionTitle kicker="History" title="Recent Completed & Cancelled" />
            <ul className="space-y-2.5">
              {recentHistory.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <RequestCard req={r} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
