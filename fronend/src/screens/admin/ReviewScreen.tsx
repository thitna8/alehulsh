import { useState } from "react";
import { CheckCircle2, XCircle, Scale, RotateCw, ShieldCheck } from "lucide-react";
import { resolveAppeal, useAppState, verifyAssistanceReview } from "../../lib/store";
import { Avatar, Button, Card, Input, SectionTitle, StatusPill } from "../../components/kit";
import { ReservationBadge } from "../../components/StatusBadge";

const MASKED_REQUESTS = [
  { id: "REQ-4068", requesterId: "S.A. (#882)", area: "Bole", distanceKm: 1.2, paymentStatus: "Reserved" as const, status: "completed" },
  { id: "REQ-4069", requesterId: "H.T. (#419)", area: "Kazanchis", distanceKm: 2.5, paymentStatus: "Not Reserved" as const, status: "accepted" },
  { id: "REQ-4070", requesterId: "M.G. (#519)", area: "Sarbet", distanceKm: 3.1, paymentStatus: "Reserved" as const, status: "searching" },
  { id: "REQ-4071", requesterId: "T.B. (#310)", area: "Piassa", distanceKm: 4.0, paymentStatus: "Not Reserved" as const, status: "none_available" },
];

export default function ReviewScreen() {
  const { adminReviews, adminAppeals } = useAppState();
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <Card className="border-[#1E7F74]/30 bg-[#E6F4F1]">
        <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#102A43]">
          <ShieldCheck className="h-4 w-4 text-[#1E7F74]" /> Masked PII &amp; Fair Review Policy
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-[#486581]">
          Reviews use masked requester IDs/initials only (no private phone numbers, home addresses, or trauma notes). Silent women never auto-penalize worker claims (Rule #8).
        </p>
      </Card>

      {/* Requests Table (Masked PII + Payment Reservation Inspection) */}
      <section className="space-y-3">
        <SectionTitle kicker="Live & Recent Dispatch" title="SOS Requests Log (Masked IDs)" />
        <div className="overflow-x-auto rounded-2xl border border-[#D9E2EC] bg-white shadow-xs">
          <table className="w-full min-w-[620px] border-collapse">
            <thead className="border-b border-[#D9E2EC] bg-[#F8F9FA]">
              <tr>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Request ID</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Masked User</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Area</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Payment Reservation</th>
                <th className="px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wider text-[#486581]">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {MASKED_REQUESTS.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8F9FA]">
                  <td className="px-4 py-3 text-[13px] font-bold text-[#102A43]">{r.id}</td>
                  <td className="px-4 py-3 text-[13px] text-[#486581]">{r.requesterId}</td>
                  <td className="px-4 py-3 text-[13px] text-[#486581]">
                    {r.area} ({r.distanceKm} km)
                  </td>
                  <td className="px-4 py-3">
                    <ReservationBadge paymentStatus={r.paymentStatus} compact />
                  </td>
                  <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Assistance Verification Queue */}
      <section className="space-y-3">
        <SectionTitle kicker="Reservation Inspection & Audit" title="Assistance Verification Queue" />
        <div className="grid gap-3">
          {adminReviews.map((rev) => (
            <Card key={rev.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Avatar name={rev.workerName} size={40} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-bold text-[#102A43]">
                        {rev.requestId} · {rev.area}
                      </p>
                      <span className="rounded-md bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-semibold text-[#486581]">
                        User: {rev.requesterInitials}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#486581]">
                      Worker: <strong>{rev.workerName}</strong> · Outcome: {rev.outcome} · {rev.date}
                    </p>
                    <p className="mt-1 inline-flex rounded-md bg-[#EAF2FB] px-2 py-0.5 text-[11px] font-semibold text-[#102A43]">
                      Reservation Check: {rev.paymentReservation}
                    </p>
                  </div>
                </div>
                <StatusPill status={rev.verificationStatus} />
              </div>

              {rev.reviewNote && (
                <p className="rounded-xl bg-[#F8F9FA] px-3 py-2 text-[12px] text-[#486581]">
                  Audit Note: {rev.reviewNote}
                </p>
              )}

              {rev.verificationStatus === "pending" && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    className="!min-h-[36px] !px-3.5 !text-[12px]"
                    onClick={() => verifyAssistanceReview(rev.id, "approved", "Verified assistance completion.")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    variant="outline"
                    className="!min-h-[36px] !px-3.5 !text-[12px] !text-[#D92D20]"
                    onClick={() =>
                      verifyAssistanceReview(rev.id, "rejected", "Rejected on initial review — eligible for Second Review.")
                    }
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              )}

              {/* Explicit Second-Review Escalation for Rejected Claims */}
              {rev.verificationStatus === "rejected" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF]/70 px-3 py-2.5">
                  <p className="text-[12px] font-medium text-[#B45309]">
                    Claim rejected — escalate to Second-Review Dispute Queue if worker/user contests.
                  </p>
                  <Button
                    variant="outline"
                    className="!min-h-[34px] !px-3 !text-[12px]"
                    onClick={() =>
                      verifyAssistanceReview(rev.id, "second_review", "Escalated to coordinator Second Review.")
                    }
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Open Second Review
                  </Button>
                </div>
              )}

              {rev.verificationStatus === "second_review" && (
                <div className="space-y-2 rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] p-3">
                  <p className="text-[12px] font-bold text-[#102A43]">Second-Review Final Decision</p>
                  <Input
                    value={notes[rev.id] || ""}
                    onChange={(e) => setNotes({ ...notes, [rev.id]: e.target.value })}
                    placeholder="Second-review justification (optional)"
                    className="!min-h-[38px] !text-[13px]"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      className="!min-h-[34px] !px-3 !text-[12px]"
                      onClick={() =>
                        verifyAssistanceReview(
                          rev.id,
                          "approved",
                          notes[rev.id] || "Approved on Second Review."
                        )
                      }
                    >
                      Approve on Second Review
                    </Button>
                    <Button
                      variant="ghost"
                      className="!min-h-[34px] !px-3 !text-[12px] !text-[#D92D20]"
                      onClick={() =>
                        verifyAssistanceReview(
                          rev.id,
                          "rejected",
                          notes[rev.id] || "Upheld rejection after Second Review."
                        )
                      }
                    >
                      Uphold Rejection
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>

      {/* Dispute & Appeals Second-Review Queue */}
      <section className="space-y-3">
        <SectionTitle kicker="Dispute Resolution" title="Second-Review & Appeals Queue" />
        <div className="grid gap-3">
          {adminAppeals.map((a) => (
            <Card key={a.id} className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[14px] font-bold text-[#102A43]">
                    <Scale className="h-4 w-4 text-[#1E7F74]" /> {a.requester}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#486581]">{a.reason}</p>
                  <p className="mt-0.5 text-[11px] text-[#627D98]">Filed: {a.date}</p>
                </div>
                <StatusPill status={a.status} />
              </div>

              {a.secondReviewNote && (
                <p className="rounded-lg bg-[#F8F9FA] px-3 py-2 text-[12px] text-[#486581]">
                  Second-review note: {a.secondReviewNote}
                </p>
              )}

              {(a.status === "open" || a.status === "second_review") && (
                <div className="space-y-2 pt-1">
                  <Input
                    value={notes[a.id] || ""}
                    onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
                    placeholder="Add coordinator audit note (optional)"
                    className="!min-h-[38px] !text-[13px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {a.status === "open" && (
                      <Button
                        variant="outline"
                        className="!min-h-[36px] !px-3 !text-[12px]"
                        onClick={() =>
                          resolveAppeal(a.id, "second_review", notes[a.id] || "Escalated for second review.")
                        }
                      >
                        Send to Second Review
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      className="!min-h-[36px] !px-3 !text-[12px]"
                      onClick={() => resolveAppeal(a.id, "resolved", notes[a.id])}
                    >
                      Approve / Resolve
                    </Button>
                    <Button
                      variant="ghost"
                      className="!min-h-[36px] !px-3 !text-[12px] !text-[#D92D20]"
                      onClick={() => resolveAppeal(a.id, "rejected", notes[a.id])}
                    >
                      Reject Claim
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
