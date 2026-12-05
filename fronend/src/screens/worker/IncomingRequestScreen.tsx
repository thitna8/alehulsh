import { useAppState, acceptWorkerRequest, declineWorkerRequest } from "../../lib/store";
import RequestCard from "../../components/RequestCard";
import { EmptyState } from "../../components/kit";
import { ClipboardList } from "lucide-react";

export default function IncomingRequestScreen() {
  const { workerQueue } = useAppState();
  const pending = workerQueue.filter((r) => r.status === "pending");

  if (pending.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList className="h-6 w-6" />}
        title="Queue is clear"
        body="New incoming SOS requests will appear here with coarse area and reservation status."
      />
    );
  }

  return (
    <div className="space-y-3">
      {pending.map((req) => (
        <RequestCard
          key={req.id}
          req={req}
          onAccept={acceptWorkerRequest}
          onDecline={declineWorkerRequest}
        />
      ))}
    </div>
  );
}
