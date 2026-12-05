import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Phone, X, RotateCcw, ShieldCheck, CheckCircle2 } from "lucide-react";
import { EMERGENCY_PHONE, SEARCH_TIMEOUT_MS } from "../../constants";
import { cancelSOS, completeSOS, resetSOS, setLocationConsent, setScreen, useAppState } from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import CountdownRing from "../../components/CountdownRing";
import EmergencyMap from "../../components/EmergencyMap";
import { Avatar, Button, Card, ConfirmDialog } from "../../components/kit";
import { StatusBadge } from "../../components/StatusBadge";

const STAGES = [
  { key: "submitted", label: "Request submitted" },
  { key: "searching", label: "Searching nearby verified workers" },
  { key: "accepted", label: "Assistance Worker accepted" },
  { key: "en_route", label: "Exact pin shared · Worker en route" },
  { key: "completed", label: "Safe completion confirmed" },
];

function stageIndex(status: string): number {
  if (status === "submitted") return 0;
  if (status === "searching") return 1;
  if (status === "accepted") return 3;
  if (status === "completed") return 4;
  return 0;
}

export default function SOSScreen() {
  const { sosRequest, locationConsent } = useAppState();
  const reduce = useReducedMotion();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!sosRequest) return;
    const tick = () => setElapsedMs(Math.max(0, Date.now() - sosRequest.createdAt));
    tick();
    const id = window.setInterval(tick, 250);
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
  const remainingSearchMs = Math.max(0, SEARCH_TIMEOUT_MS - elapsedMs);
  const preciseMap = status === "accepted" || status === "completed";

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Emergency SOS" subtitle={`Request ${sosRequest.id}`} />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-[18px] font-bold text-[#102A43]">Request Status</h1>
          <StatusBadge status={status} />
        </div>

        {/* Location consent reminder if not yet confirmed */}
        {!locationConsent && (status === "submitted" || status === "searching") && (
          <Card className="border-[#C5DCF5] bg-[#EAF2FB] space-y-2">
            <p className="text-[13px] font-semibold text-[#102A43]">Location Sharing Consent</p>
            <p className="text-[12px] leading-relaxed text-[#486581]">
              Only your approximate area (~1 km) is shown during search. Your exact GPS pin unlocks only if a verified worker accepts.
            </p>
            <Button variant="secondary" className="!min-h-[38px] !text-[12px]" onClick={() => setLocationConsent(true)}>
              I Understand &amp; Consent
            </Button>
          </Card>
        )}

        {/* Search CountdownRing while waiting */}
        {(status === "submitted" || status === "searching") && (
          <div className="flex justify-center py-2">
            <CountdownRing
              remaining={remainingSearchMs}
              total={SEARCH_TIMEOUT_MS}
              tone="#1E7F74"
              size={172}
              label={status === "submitted" ? "sending" : "seconds left"}
              caption="Searching nearby"
            />
          </div>
        )}

        {/* Emergency Map (coarse before accept, precise after accept) */}
        <EmergencyMap
          precise={preciseMap}
          area={sosRequest.area}
          address={sosRequest.address}
          lat={sosRequest.lat}
          lng={sosRequest.lng}
          helperName={sosRequest.workerName}
        />

        {/* 5-stage progress tracker */}
        <Card>
          <ul className="space-y-3">
            {STAGES.map((s, i) => {
              const done = i < currentStage || status === "completed";
              const active = i === currentStage && status !== "completed" && status !== "cancelled" && status !== "none_available";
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

        {/* Accepted worker card */}
        {status === "accepted" && (
          <div className="space-y-3">
            <Card className="flex items-center gap-3 border-[#239B68]/40">
              <Avatar name={sosRequest.workerName || "Worker"} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-[#102A43]">{sosRequest.workerName}</p>
                <p className="text-[12px] text-[#486581]">
                  Verified Worker · ETA ~{sosRequest.workerEta} min
                </p>
              </div>
              <StatusBadge status="accepted" label="On the way" />
            </Card>
            <Button variant="secondary" full onClick={completeSOS}>
              <CheckCircle2 className="h-4 w-4" /> Confirm I Am Safe
            </Button>
          </div>
        )}

        {/* Cancel button during active search/accepted */}
        {(status === "submitted" || status === "searching" || status === "accepted") && (
          <Button variant="outline" full onClick={() => setCancelOpen(true)}>
            <X className="h-4 w-4" /> Cancel Request
          </Button>
        )}

        {/* No-worker fallback with real tel:991 and Support Hub navigation */}
        {status === "none_available" && (
          <Card className="space-y-3 border-[#F0D9A8] bg-[#FBF3DF]/60">
            <p className="text-[14px] font-semibold text-[#102A43]">No Assistance Workers available right now</p>
            <p className="text-[13px] leading-relaxed text-[#486581]">
              Please call emergency services directly or open the Support Hub for immediate local options.
            </p>
            <div className="grid gap-2">
              <a
                href={`tel:${EMERGENCY_PHONE}`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D92D20] px-5 text-[15px] font-semibold text-white hover:bg-[#B42318]"
              >
                <Phone className="h-4 w-4" /> Call Emergency Services ({EMERGENCY_PHONE})
              </a>
              <Button variant="outline" full onClick={() => setScreen("support")}>
                Browse Support Hub
              </Button>
              <Button variant="ghost" full onClick={resetSOS}>
                <RotateCcw className="h-4 w-4" /> Back to Home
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

        {status === "completed" && (
          <Card className="space-y-3 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-[#239B68]" />
            <p className="text-[14px] font-medium text-[#102A43]">Assistance completed. Take care of yourself.</p>
            <Button full onClick={resetSOS}>Back to Home</Button>
          </Card>
        )}

        {/* Direct 991 always wired */}
        <p className="text-center text-[13px] text-[#486581]">
          In immediate danger?{" "}
          <a href={`tel:${EMERGENCY_PHONE}`} className="font-bold text-[#D92D20] underline underline-offset-2">
            Call {EMERGENCY_PHONE} now
          </a>
        </p>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this SOS request?"
        body="Search will stop immediately. Your trusted contacts will remain saved."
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
