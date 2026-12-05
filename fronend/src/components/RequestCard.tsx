import { useState } from "react";
import { MapPin, Clock, CheckCircle2, XCircle, AlertTriangle, ShieldAlert } from "lucide-react";
import type { WorkerRequest } from "../types";
import { Button, Card, Input } from "./kit";
import { ReservationBadge, StatusBadge } from "./StatusBadge";

interface RequestCardProps {
  req: WorkerRequest;
  onAccept?: (id: string) => void;
  onDecline?: (id: string) => void;
  onConfirmArrival?: (id: string) => void;
  onSubmitCompletion?: (id: string, notes: string, outcome: string) => void;
  onSafetyCancel?: (id: string, reason: string) => void;
}

export default function RequestCard({
  req,
  onAccept,
  onDecline,
  onConfirmArrival,
  onSubmitCompletion,
  onSafetyCancel,
}: RequestCardProps) {
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState("Resolved safely");
  const [showReport, setShowReport] = useState(false);
  const [showSafetyCancel, setShowSafetyCancel] = useState(false);
  const [safetyReason, setSafetyReason] = useState("Unsafe surroundings for solo entry — escalating to 991");

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#EAF2FB] text-[#102A43]">
            <MapPin className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[12px] font-bold tracking-wide text-[#627D98]">{req.id}</p>
              <span className="text-[#D9E2EC]">·</span>
              <p className="text-[14px] font-semibold text-[#102A43]">{req.area}</p>
            </div>
            <p className="text-[13px] text-[#486581]">
              ~{req.distanceKm} km away (simulated distance)
            </p>
          </div>
        </div>
        <StatusBadge status={req.status} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#486581]">
        <ReservationBadge paymentStatus={req.paymentStatus} amount={req.reservedAmountEtb ?? 100} />
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {new Date(req.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>

      {req.status === "pending" && onAccept && onDecline && (
        <div className="flex gap-2 pt-1">
          <Button variant="secondary" full onClick={() => onAccept(req.id)}>
            <CheckCircle2 className="h-4 w-4" /> Accept
          </Button>
          <Button variant="outline" full onClick={() => onDecline(req.id)}>
            <XCircle className="h-4 w-4" /> Decline
          </Button>
        </div>
      )}

      {req.status === "accepted" && !req.arrivedAt && onConfirmArrival && (
        <div className="space-y-2 pt-1">
          <Button variant="primary" full onClick={() => onConfirmArrival(req.id)}>
            <MapPin className="h-4 w-4" /> Mark Arrived
          </Button>
          {onSafetyCancel && !showSafetyCancel && (
            <Button variant="ghost" full onClick={() => setShowSafetyCancel(true)} className="!text-[#B45309]">
              <AlertTriangle className="h-4 w-4" /> Safety Cancel
            </Button>
          )}
        </div>
      )}

      {req.status === "accepted" && req.arrivedAt && !showReport && onSubmitCompletion && (
        <div className="space-y-2 pt-1">
          <Button variant="secondary" full onClick={() => setShowReport(true)}>
            <CheckCircle2 className="h-4 w-4" /> Submit Completion Report
          </Button>
          {onSafetyCancel && !showSafetyCancel && (
            <Button variant="ghost" full onClick={() => setShowSafetyCancel(true)} className="!text-[#B45309]">
              <AlertTriangle className="h-4 w-4" /> Safety Cancel
            </Button>
          )}
        </div>
      )}

      {showSafetyCancel && onSafetyCancel && (
        <div className="space-y-2 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF] p-3">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#B45309]">
            <ShieldAlert className="h-4 w-4 shrink-0" /> Worker Safety Protocol
          </p>
          <p className="text-[12px] leading-relaxed text-[#486581]">
            Never enter an armed or life-threatening scene alone. Cancelling for safety immediately logs the reason and prompts 991 escalation.
          </p>
          <Input label="Safety reason" value={safetyReason} onChange={(e) => setSafetyReason(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="outline" full onClick={() => setShowSafetyCancel(false)}>Back</Button>
            <Button
              variant="emergency"
              full
              onClick={() => {
                onSafetyCancel(req.id, safetyReason);
                setShowSafetyCancel(false);
              }}
            >
              Confirm Safety Cancel
            </Button>
          </div>
        </div>
      )}

      {showReport && onSubmitCompletion && (
        <div className="space-y-2.5 rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] p-3">
          <Input
            label="Assistance Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Brief factual summary (no sensitive trauma details)"
          />
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-[#102A43]">Outcome</span>
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D9E2EC] bg-white px-3 text-[14px] text-[#102A43] focus:border-[#1E7F74] focus:outline-none"
            >
              <option>Resolved safely</option>
              <option>Referred to support organization</option>
              <option>Emergency services (991) engaged</option>
              <option>No contact possible</option>
            </select>
          </label>
          <div className="flex gap-2">
            <Button variant="outline" full onClick={() => setShowReport(false)}>Back</Button>
            <Button
              variant="secondary"
              full
              disabled={!notes.trim()}
              onClick={() => {
                onSubmitCompletion(req.id, notes.trim(), outcome);
                setShowReport(false);
              }}
            >
              Submit Report
            </Button>
          </div>
        </div>
      )}

      {req.status === "completed" && (
        <div className="rounded-xl bg-[#E7F6EE] px-3 py-2 text-[13px] text-[#1B7A52]">
          <p className="font-semibold">Completed — {req.completionOutcome}</p>
          {req.completionNotes && <p className="mt-0.5 text-[#239B68]">{req.completionNotes}</p>}
        </div>
      )}

      {req.status === "safety_cancelled" && (
        <div className="rounded-xl bg-[#FBF3DF] px-3 py-2 text-[13px] text-[#B45309]">
          <p className="font-semibold">Safety Cancelled</p>
          {req.safetyCancelReason && <p className="mt-0.5">{req.safetyCancelReason}</p>}
        </div>
      )}
    </Card>
  );
}
