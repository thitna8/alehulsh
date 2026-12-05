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
import { Button, EmptyState } from "../../components/kit";
import RequestCard from "../../components/RequestCard";

export default function ActiveRequestScreen() {
  const { workerQueue } = useAppState();
  const active = workerQueue.find((r) => r.status === "accepted");

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Active Request" subtitle="Navigation unlocked after acceptance" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        {/* Prominent Safety Notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] px-3.5 py-3 text-[12px] leading-relaxed text-[#102A43]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <span>
            Never enter an unsafe situation. Cancel immediately and contact emergency services if a scene is dangerous.
          </span>
        </div>

        {active ? (
          <>
            {/* Rule #7: Exact EmergencyMap only visible after acceptance */}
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
              <Phone className="h-4 w-4" /> Contact Emergency Services ({EMERGENCY_PHONE})
            </a>
          </>
        ) : (
          <EmptyState
            icon={<Navigation className="h-6 w-6" />}
            title="No active request"
            body="Accept an incoming request to unlock exact EmergencyMap navigation, Mark as Arrived, and Completion Report."
          />
        )}

        {!active && (
          <Button variant="outline" full onClick={() => setWorkerTab("incoming")}>
            View Incoming Requests
          </Button>
        )}
      </div>
    </div>
  );
}
