import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Phone, X, RotateCcw, ShieldCheck, CheckCircle2, MapPin, Lock, Users, WifiOff, Flag } from "lucide-react";
import { EMERGENCY_PHONE, OFFER_WINDOW_MS, SEARCH_TIMEOUT_MS, VOICE_COUNTDOWN_MS } from "../../constants";
import {
  cancelSOS,
  completeSOS,
  confirmSOSConsent,
  dismissQueuedSOS,
  dispatchSOSNow,
  flushOfflineSOSQueue,
  reportSOSHelper,
  resetSOS,
  setScreen,
  triggerSOS,
  useAppState,
} from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import CountdownRing from "../../components/CountdownRing";
import EmergencyMap from "../../components/EmergencyMap";
import { Avatar, Button, Card, ConfirmDialog, Input } from "../../components/kit";
import { StatusBadge } from "../../components/StatusBadge";

const STAGES = [
  { key: "searching", label: "1. Finding assistance" },
  { key: "worker_found", label: "2. Worker found (10s offer window)" },
  { key: "accepted", label: "3. Worker accepted (exact pin unlocked)" },
  { key: "arriving", label: "4. Worker arriving / arrived" },
  { key: "completed", label: "5. Assistance completed" },
];

function stageIndex(status: string): number {
  if (status === "searching" || status === "submitted") return 0;
  if (status === "worker_found") return 1;
  if (status === "accepted") return 2;
  if (status === "arriving") return 3;
  if (status === "completed") return 4;
  return 0;
}

export default function SOSScreen() {
  const { sosRequest, contacts, settings, staleQueuedSos, isBrowserOnline } = useAppState();
  const reduce = useReducedMotion();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [manualArea, setManualArea] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!sosRequest) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 150);
    return () => clearInterval(id);
  }, [sosRequest]);

  if (!sosRequest) {
    return (
      <div className="flex flex-col bg-[#F8F9FA]">
        <AppHeader title="SOS Tracker" />
        <div className="flex min-h-[540px] flex-col items-center justify-center gap-4 px-6 text-center">
          <ShieldCheck className="h-12 w-12 text-[#1E7F74]" />
          <p className="text-[15px] text-[#486581]">No active emergency request.</p>
          <Button onClick={resetSOS}>Back to Home</Button>
        </div>
      </div>
    );
  }

  const status = sosRequest.status;
  const currentStage = stageIndex(status);

  const countdownRemainingMs = Math.max(0, VOICE_COUNTDOWN_MS - (nowMs - sosRequest.createdAt));
  const searchRemainingMs = Math.max(0, SEARCH_TIMEOUT_MS - (nowMs - sosRequest.createdAt));
  const offerRemainingMs = sosRequest.offerExpiresAt
    ? Math.max(0, sosRequest.offerExpiresAt - nowMs)
    : sosRequest.offerSentAt
    ? Math.max(0, OFFER_WINDOW_MS - (nowMs - sosRequest.offerSentAt))
    : OFFER_WINDOW_MS;

  const activeHelperId = sosRequest.workerId || sosRequest.offeredHelperId;
  const alreadyReported = Boolean(activeHelperId && sosRequest.reportedHelperIds?.includes(activeHelperId));

  const submitReport = async () => {
    if (!reportReason.trim()) return;
    setReportError("");
    setReportSubmitting(true);
    try {
      const res = await reportSOSHelper(reportReason.trim());
      if (!res.ok) {
        setReportError(res.error || "Could not submit report.");
      } else {
        setReportReason("");
        setReportOpen(false);
      }
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Could not submit report.");
    } finally {
      setReportSubmitting(false);
    }
  };

  const preciseMap = status === "accepted" || status === "arriving" || status === "completed";
  const canCancelAtStage =
    status === "consent" ||
    status === "countdown" ||
    status === "submitted" ||
    status === "searching" ||
    status === "worker_found" ||
    status === "accepted" ||
    status === "arriving";

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Emergency SOS" subtitle={`Request ${sosRequest.id}`} />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-[18px] font-bold text-[#102A43]">SOS Emergency Flow</h1>
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-[#EAF2FB] px-2 py-0.5 text-[11px] font-semibold text-[#17365D]">
              {sosRequest.isLiveServer ? "Live SSE" : "Demo"}
            </span>
            <StatusBadge status={status} />
          </div>
        </div>

        {/* STEP 1A: Explicit Location Permission / Consent Prompt */}
        {status === "consent" && (
          <Card className="space-y-4 border-[#102A43]/20">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EAF2FB] text-[#102A43]">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-[16px] font-bold text-[#102A43]">
                  Location-Sharing Consent
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#486581]">
                  During search, workers only see your approximate area (~1 km). Your exact GPS pin is unlocked <strong>only after a verified worker accepts</strong>.
                </p>
              </div>
            </div>

            {showManualInput && (
              <Input
                label="Describe your area (no GPS)"
                value={manualArea}
                onChange={(e) => setManualArea(e.target.value)}
                placeholder="e.g. Near Bole Medhanialem Church, blue gate"
              />
            )}

            <div className="grid gap-2">
              <Button
                variant="emergency"
                full
                onClick={() => void confirmSOSConsent({ useGps: true })}
              >
                <MapPin className="h-4 w-4" />
                {settings.sosConfirmMode === "countdown_5s"
                  ? "Consent & Start 5s SOS Countdown"
                  : "Consent & Send SOS Immediately"}
              </Button>

              {!showManualInput ? (
                <Button
                  variant="outline"
                  full
                  onClick={() => setShowManualInput(true)}
                >
                  Proceed Without GPS (Describe Area)
                </Button>
              ) : (
                <Button
                  variant="primary"
                  full
                  disabled={!manualArea.trim()}
                  onClick={() => void confirmSOSConsent({ useGps: false, manualArea })}
                >
                  Send SOS with Described Area
                </Button>
              )}

              <a
                href={`tel:${EMERGENCY_PHONE}`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D9E2EC] bg-white px-5 text-[14px] font-semibold text-[#D92D20] hover:bg-[#FEF3F2]"
              >
                <Phone className="h-4 w-4" /> Call {EMERGENCY_PHONE} Directly Instead
              </a>
            </div>
          </Card>
        )}

        {/* STEP 1B: Configurable 5-Second Activation Countdown */}
        {status === "countdown" && (
          <Card className="flex flex-col items-center space-y-4 py-6 text-center">
            <p className="text-[14px] font-semibold text-[#102A43]">
              Sending SOS in 5 seconds — tap Cancel if accidental
            </p>
            <CountdownRing
              remaining={countdownRemainingMs}
              total={VOICE_COUNTDOWN_MS}
              tone="#D92D20"
              size={180}
              label="seconds to send"
              caption={sosRequest.gpsShared ? "GPS area ready" : sosRequest.area}
            />
            <div className="flex w-full flex-col gap-2">
              <Button variant="emergency" full onClick={() => void dispatchSOSNow()}>
                Send SOS Now
              </Button>
              <Button variant="outline" full onClick={() => setCancelOpen(true)}>
                <X className="h-4 w-4" /> Cancel
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 1C: Offline SOS Queued Banner + Immediate 991 & Trusted Contacts */}
        {status === "queued_offline" && (
          <Card className="space-y-3 border-[#F0D9A8] bg-[#FBF3DF]/80">
            <div className="flex items-start gap-2.5">
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
              <div>
                <h2 className="font-display text-[15px] font-bold text-[#102A43]">
                  {staleQueuedSos
                    ? "Connection Restored — Confirm Queued SOS"
                    : "SOS Queued Offline — Ready to Sync"}
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#486581]">
                  {staleQueuedSos
                    ? "Your queued SOS is older than 15 minutes. Confirm below if you still want to send it now, or dismiss it."
                    : `Saved locally (${sosRequest.area}). It will sync automatically when connectivity returns${
                        settings.offline || !isBrowserOnline ? " (currently offline)" : ""
                      }. Do not wait if you are in danger — call 991 or a trusted contact right now.`}
                </p>
              </div>
            </div>

            <div className="grid gap-2">
              {staleQueuedSos && (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="emergency" full onClick={() => void flushOfflineSOSQueue(true)}>
                    Send Queued SOS Now
                  </Button>
                  <Button variant="outline" full onClick={dismissQueuedSOS}>
                    Dismiss Stale SOS
                  </Button>
                </div>
              )}

              <a
                href={`tel:${EMERGENCY_PHONE}`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D92D20] px-5 text-[15px] font-semibold text-white hover:bg-[#B42318]"
              >
                <Phone className="h-4 w-4" /> Call Emergency Services ({EMERGENCY_PHONE})
              </a>

              {contacts.length > 0 ? (
                <div className="space-y-1.5 rounded-xl border border-[#D9E2EC] bg-white p-3">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#102A43]">
                    <Users className="h-3.5 w-3.5 text-[#1E7F74]" /> Call Saved Trusted Contacts
                  </p>
                  {contacts.map((c) => (
                    <a
                      key={c.id}
                      href={`tel:${c.phone.replace(/\s+/g, "")}`}
                      className="flex items-center justify-between rounded-lg bg-[#F8F9FA] px-3 py-2 text-[13px] font-semibold text-[#102A43] hover:bg-[#EAF2FB]"
                    >
                      <span>{c.name}</span>
                      <span className="inline-flex items-center gap-1 text-[#1E7F74]">
                        <Phone className="h-3.5 w-3.5" /> {c.phone}
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <Button variant="outline" full onClick={() => setScreen("contacts")}>
                  <Users className="h-4 w-4" /> Open Trusted Contacts
                </Button>
              )}

              <Button variant="outline" full onClick={() => setCancelOpen(true)}>
                <X className="h-4 w-4" /> Cancel Queued Request
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 2: 5 Clear Status Stages */}
        {status !== "consent" && status !== "countdown" && status !== "queued_offline" && (
          <>
            {status === "searching" && (
              <div className="flex justify-center py-2">
                <CountdownRing
                  remaining={searchRemainingMs}
                  total={SEARCH_TIMEOUT_MS}
                  tone="#1E7F74"
                  size={168}
                  label="seconds left"
                  caption="Finding assistance"
                />
              </div>
            )}

            {status === "worker_found" && (
              <Card className="flex flex-col items-center space-y-3 border-[#1E7F74]/40 bg-[#E6F4F1]/50 py-5 text-center">
                <p className="text-[14px] font-bold text-[#102A43]">
                  Nearby verified worker found — offer sent
                </p>
                <CountdownRing
                  remaining={offerRemainingMs}
                  total={OFFER_WINDOW_MS}
                  tone="#1E7F74"
                  size={156}
                  label="10s offer window"
                  caption="Awaiting accept"
                />
              </Card>
            )}

            <EmergencyMap
              precise={preciseMap}
              area={sosRequest.area}
              address={sosRequest.address}
              lat={sosRequest.lat}
              lng={sosRequest.lng}
              helperName={preciseMap ? sosRequest.workerName : undefined}
            />

            {/* 5-Stage Progress Tracker */}
            <Card>
              <ul className="space-y-3">
                {STAGES.map((s, i) => {
                  const done = i < currentStage || status === "completed";
                  const active =
                    i === currentStage &&
                    status !== "completed" &&
                    status !== "cancelled" &&
                    status !== "none_available";
                  return (
                    <li key={s.key} className="flex items-center gap-3">
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                          done
                            ? "bg-[#239B68] text-white"
                            : active
                            ? "bg-[#102A43] text-white"
                            : "bg-[#EEF1F5] text-[#627D98]"
                        }`}
                      >
                        {done ? "✓" : i + 1}
                      </span>
                      <span
                        className={`text-[13px] ${
                          active ? "font-semibold text-[#102A43]" : done ? "text-[#486581]" : "text-[#829AB1]"
                        }`}
                      >
                        {s.label}
                      </span>
                      {active && !reduce && (
                        <motion.span
                          className="ml-auto h-2 w-2 rounded-full bg-[#1E7F74]"
                          animate={{ opacity: [1, 0.3, 1] }}
                          transition={{ duration: 1.2, repeat: Infinity }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          </>
        )}

        {/* Stage 3: Worker Accepted (+ calm completion option when live) */}
        {status === "accepted" && (
          <Card className="space-y-3 border-[#239B68]/40">
            <div className="flex items-center gap-3">
              <Avatar name={sosRequest.workerName || "Worker"} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-[#102A43]">{sosRequest.workerName}</p>
                <p className="text-[12px] text-[#486581]">
                  Verified Assistance Worker · ETA ~{sosRequest.workerEta ?? 5} min
                </p>
              </div>
              <StatusBadge status="accepted" label="Accepted" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="secondary" full onClick={() => completeSOS("confirmed_safe")}>
                <CheckCircle2 className="h-4 w-4" /> Complete (I Am Safe)
              </Button>
              <Button variant="outline" full onClick={() => completeSOS("silent_protected")}>
                Complete Silently
              </Button>
            </div>
          </Card>
        )}

        {/* Stage 4: Worker Arriving / Arrived Confirmation + Calm Check-In */}
        {status === "arriving" && (
          <Card className="space-y-3 border-[#1E7F74]/40 bg-[#E6F4F1]/60">
            <div className="flex items-center gap-3">
              <Avatar name={sosRequest.workerName || "Worker"} size={42} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-[#102A43]">
                  {sosRequest.workerName} has arrived
                </p>
                <p className="text-[12px] text-[#486581]">
                  Calm check-in: tap below if you are safe, or remain silent — you are protected either way.
                </p>
              </div>
            </div>
            <div className="grid gap-2">
              <Button variant="secondary" full onClick={() => completeSOS("confirmed_safe")}>
                <CheckCircle2 className="h-4 w-4" /> I Am Safe — Complete Check-In
              </Button>
              <Button variant="outline" full onClick={() => completeSOS("silent_protected")}>
                Finish Without Responding (Silent Protection)
              </Button>
            </div>
          </Card>
        )}

        {/* Cancellation available at EVERY active stage */}
        {canCancelAtStage && status !== "countdown" && (
          <Button variant="outline" full onClick={() => setCancelOpen(true)}>
            <X className="h-4 w-4" /> Cancel Request
          </Button>
        )}

        {/* No Worker Available Fallback */}
        {status === "none_available" && (
          <Card className="space-y-3 border-[#F0D9A8] bg-[#FBF3DF]/60">
            <p className="text-[15px] font-bold text-[#102A43]">No Assistance Workers available right now</p>
            <p className="text-[13px] leading-relaxed text-[#486581]">
              Please call emergency services directly, contact a trusted person below, or open the Support Hub.
            </p>
            <div className="grid gap-2">
              <a
                href={`tel:${EMERGENCY_PHONE}`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D92D20] px-5 text-[15px] font-semibold text-white hover:bg-[#B42318]"
              >
                <Phone className="h-4 w-4" /> Call Emergency Services ({EMERGENCY_PHONE})
              </a>

              {contacts.length > 0 ? (
                <div className="space-y-1.5 rounded-xl border border-[#D9E2EC] bg-white p-3">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#102A43]">
                    <Users className="h-3.5 w-3.5 text-[#1E7F74]" /> Call Saved Trusted Contacts
                  </p>
                  {contacts.map((c) => (
                    <a
                      key={c.id}
                      href={`tel:${c.phone.replace(/\s+/g, "")}`}
                      className="flex items-center justify-between rounded-lg bg-[#F8F9FA] px-3 py-2 text-[13px] font-semibold text-[#102A43] hover:bg-[#EAF2FB]"
                    >
                      <span>{c.name}</span>
                      <span className="inline-flex items-center gap-1 text-[#1E7F74]">
                        <Phone className="h-3.5 w-3.5" /> {c.phone}
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <Button variant="outline" full onClick={() => setScreen("contacts")}>
                  <Users className="h-4 w-4" /> Add Trusted Contacts
                </Button>
              )}

              <Button variant="outline" full onClick={() => setScreen("support")}>
                Open Support Hub (Free &amp; Private)
              </Button>
              <Button variant="ghost" full onClick={() => void triggerSOS("manual")}>
                <RotateCcw className="h-4 w-4" /> Try SOS Search Again
              </Button>
            </div>
          </Card>
        )}

        {status === "cancelled" && (
          <Card className="space-y-3 text-center">
            <p className="text-[14px] text-[#486581]">Your SOS request was cancelled.</p>
            <Button full onClick={resetSOS}>Back to Home</Button>
          </Card>
        )}

        {/* Stage 5: Completed + Rule #8 Silent Protection Guarantee */}
        {status === "completed" && (
          <Card className="space-y-3 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-[#239B68]" />
            <p className="text-[15px] font-bold text-[#102A43]">Assistance Completed</p>
            <p className="rounded-xl bg-[#E6F4F1] p-3 text-[12px] leading-relaxed text-[#102A43]">
              <strong>Rule #8 Protection:</strong> Whether you tap "I Am Safe" or remain silent, you are never penalized and worker/support claims are never auto-rejected due to user silence.
            </p>
            <Button full onClick={resetSOS}>Back to Home</Button>
          </Card>
        )}

        {/* Post-SOS Helper Report (POST /api/reports) */}
        {activeHelperId && (status === "accepted" || status === "arriving" || status === "completed" || status === "cancelled") && (
          <Card className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#102A43]">
                <Flag className="h-4 w-4 text-[#B45309]" /> Safety Concern About Helper?
              </p>
              {alreadyReported ? (
                <span className="rounded-md bg-[#E6F4F1] px-2.5 py-1 text-[11px] font-semibold text-[#1E7F74]">
                  Report Submitted
                </span>
              ) : (
                <Button
                  variant="ghost"
                  className="!min-h-[34px] !px-2.5 !text-[12px]"
                  onClick={() => setReportOpen(!reportOpen)}
                >
                  {reportOpen ? "Close" : "Report Helper"}
                </Button>
              )}
            </div>

            {reportOpen && !alreadyReported && (
              <div className="space-y-2.5 border-t border-[#E4E7EC] pt-2.5">
                <Input
                  label="Reason for report"
                  value={reportReason}
                  onChange={(e) => {
                    setReportReason(e.target.value);
                    setReportError("");
                  }}
                  placeholder="Describe what happened safely"
                  error={reportError}
                />
                <Button
                  variant="outline"
                  full
                  disabled={reportSubmitting || !reportReason.trim()}
                  onClick={() => void submitReport()}
                >
                  {reportSubmitting ? "Submitting…" : "Submit Helper Report"}
                </Button>
              </div>
            )}
          </Card>
        )}

        {/* Always-available direct 991 dialer */}
        <p className="text-center text-[13px] text-[#486581]">
          In immediate danger?{" "}
          <a href={`tel:${EMERGENCY_PHONE}`} className="font-bold text-[#D92D20] underline underline-offset-2">
            Call {EMERGENCY_PHONE} directly
          </a>
        </p>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this SOS request?"
        body="Search and worker dispatch will stop immediately. You can start a new SOS anytime."
        confirmLabel="Yes, cancel"
        danger
        onConfirm={() => {
          cancelSOS();
          setCancelOpen(false);
        }}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
