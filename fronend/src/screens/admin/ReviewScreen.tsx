import { useState } from "react";
import { CheckCircle2, Flag, Scale } from "lucide-react";
import { resolveAppeal, useAppState, verifyAssistanceReview } from "../../lib/store";
import { Avatar, Button, Card, Input, SectionTitle, StatusPill } from "../../components/kit";

export default function ReviewScreen() {
  const { adminReviews, adminAppeals } = useAppState();
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <Card className="border-[#1E7F74]/30 bg-[#E6F4F1]">
        <p className="text-[13px] font-bold text-[#102A43]">Minimal User PII Policy</p>
        <p className="mt-0.5 text-[12px] text-[#486581]">
          Admin review surfaces only request IDs, initials, coarse areas, and worker completion outcomes — never private survivor notes or full home addresses.
        </p>
      </Card>

      {/* Assistance Verification */}
      <section className="space-y-3">
        <SectionTitle kicker="Quality & Payout Audit" title="Assistance Verification" />
        <div className="grid gap-3">
          {adminReviews.map((rev) => (
            <Card key={rev.id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={rev.workerName} size={38} />
                <div>
                  <p className="text-[14px] font-bold text-[#102A43]">
                    {rev.requestId} · {rev.area} ({rev.requesterInitials})
                  </p>
                  <p className="text-[12px] text-[#486581]">
                    Worker: {rev.workerName} · Outcome: {rev.outcome} · {rev.date}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <StatusPill status={rev.verificationStatus} />
                {rev.verificationStatus === "pending" && (
                  <>
                    <Button
                      variant="secondary"
                      className="!min-h-[36px] !px-3 !text-[12px]"
                      onClick={() => verifyAssistanceReview(rev.id, "verified")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                    </Button>
                    <Button
                      variant="outline"
                      className="!min-h-[36px] !px-3 !text-[12px] !text-[#D92D20]"
                      onClick={() => verifyAssistanceReview(rev.id, "flagged")}
                    >
                      <Flag className="h-3.5 w-3.5" /> Flag
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Second-Review Disputes / Appeals */}
      <section className="space-y-3">
        <SectionTitle kicker="Dispute Resolution" title="Appeals & Second-Review Workflow" />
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
                    placeholder="Add coordinator note (optional)"
                    className="!min-h-[38px] !text-[13px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {a.status === "open" && (
                      <Button
                        variant="outline"
                        className="!min-h-[36px] !px-3 !text-[12px]"
                        onClick={() => resolveAppeal(a.id, "second_review", notes[a.id] || "Escalated for second review.")}
                      >
                        Send to Second Review
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      className="!min-h-[36px] !px-3 !text-[12px]"
                      onClick={() => resolveAppeal(a.id, "resolved", notes[a.id])}
                    >
                      Resolve
                    </Button>
                    <Button
                      variant="ghost"
                      className="!min-h-[36px] !px-3 !text-[12px] !text-[#D92D20]"
                      onClick={() => resolveAppeal(a.id, "rejected", notes[a.id])}
                    >
                      Reject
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
