import { useState } from "react";
import {
  Phone,
  Users,
  HeartHandshake,
  BookOpen,
  MessageCircle,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import { EMERGENCY_PHONE } from "../../constants";
import { SAFETY_TIPS } from "../../data/content";
import { getLabels } from "../../data/i18n";
import {
  dismissQueuedSOS,
  flushOfflineSOSQueue,
  setScreen,
  triggerSOS,
  useAppState,
} from "../../lib/store";
import { getSimulatedNearbyAvailability } from "../../services/requests";
import AppHeader from "../../components/AppHeader";
import InstallPWABanner from "../../components/InstallPWABanner";
import { Avatar, Button, Card, OfflineBanner, SectionTitle } from "../../components/kit";
import SOSButton from "../../components/SOSButton";
import { SimulatedBadge } from "../../components/StatusBadge";
import VoiceGuardCard from "../../components/VoiceGuardCard";

export default function HomeScreen() {
  const {
    profile,
    settings,
    contacts,
    language,
    sosRequest,
    queuedOfflineCount,
    staleQueuedSos,
    isBrowserOnline,
  } = useAppState();
  const { canInstall, promptInstall } = usePWAInstall();
  const [tipIndex, setTipIndex] = useState(0);

  const isOfflineNow = settings.offline || !isBrowserOnline;
  const hasQueuedOfflineSos = sosRequest?.status === "queued_offline" || queuedOfflineCount > 0;

  const labels = getLabels(language);
  const firstName = profile?.name?.split(" ")[0] || "friend";
  const nearby = getSimulatedNearbyAvailability();
  const emergencyContacts = contacts.filter((c) => c.isEmergency);
  const quickCallContacts = emergencyContacts.length > 0 ? emergencyContacts : contacts.slice(0, 2);
  const currentTip = SAFETY_TIPS[tipIndex];

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader />

      <div className="flex flex-col gap-5 px-4 py-5 sm:px-5">
        {/* Calm greeting */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-[22px] font-bold text-[#102A43]">
              {labels.greeting}, {firstName}
            </h1>
            <p className="mt-0.5 text-[14px] text-[#486581]">
              You are safe to browse privately. Help is always one tap away.
            </p>
          </div>
          {canInstall && (
            <Button
              variant="outline"
              onClick={() => void promptInstall()}
              className="!min-h-[38px] shrink-0 !px-3 !text-[12px]"
            >
              <Download className="h-3.5 w-3.5" /> Install
            </Button>
          )}
        </div>

        {isOfflineNow && <OfflineBanner />}

        {hasQueuedOfflineSos && (
          <Card className="space-y-2.5 border-[#F0D9A8] bg-[#FBF3DF]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-[#102A43]">
                {staleQueuedSos ? "Queued SOS Ready (Older Request)" : "Offline SOS Queued"}
              </p>
              <button
                type="button"
                onClick={() => setScreen("request-status")}
                className="text-[12px] font-semibold text-[#102A43] underline underline-offset-2"
              >
                View Status
              </button>
            </div>
            <p className="text-[12px] leading-relaxed text-[#486581]">
              {staleQueuedSos
                ? "You are back online. Confirm whether to dispatch your queued SOS now or dismiss it."
                : "Saved locally on this device and registered for automatic sync when connection returns. For urgent help now, call 991 or a trusted contact."}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`tel:${EMERGENCY_PHONE}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D92D20] px-3.5 text-[12px] font-semibold text-white hover:bg-[#B42318]"
              >
                <Phone className="h-3.5 w-3.5" /> Call {EMERGENCY_PHONE}
              </a>
              {staleQueuedSos && (
                <>
                  <Button
                    variant="secondary"
                    className="!min-h-[38px] !px-3 !text-[12px]"
                    onClick={() => void flushOfflineSOSQueue(true)}
                  >
                    Send Now
                  </Button>
                  <Button
                    variant="outline"
                    className="!min-h-[38px] !px-3 !text-[12px]"
                    onClick={dismissQueuedSOS}
                  >
                    Dismiss
                  </Button>
                </>
              )}
            </div>
          </Card>
        )}

        {/* Prominent SOS Button with explicit "Always Free" label */}
        <SOSButton
          onTrigger={() => void triggerSOS("manual")}
          offline={isOfflineNow}
          label={labels.sendSosBtn}
          freeLabel={labels.sosFreeLabel}
        />

        {/* Voice Guard Card */}
        <VoiceGuardCard />

        {/* Simulated Nearby Availability Indicator */}
        <Card className="flex items-start gap-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              settings.noWorkersDemo
                ? "bg-[#FBF3DF] text-[#B45309]"
                : "bg-[#E6F4F1] text-[#1E7F74]"
            }`}
          >
            <MapPin className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] font-semibold text-[#102A43]">
                {settings.noWorkersDemo
                  ? "0 workers in demo range"
                  : `${nearby.simulatedAvailableCount} nearby helpers in ${nearby.area}`}
              </p>
              <SimulatedBadge label={labels.nearbySimLabel} />
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-[#486581]">
              {settings.locationSharing
                ? "Approximate area only (~1 km). Your exact pin stays private unless an Assistance Worker accepts your SOS."
                : "Location sharing is off — SOS still works and you can share your area manually."}
            </p>
          </div>
        </Card>

        {/* Emergency Contacts (1-tap call) */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <SectionTitle kicker="Trusted Circle" title="Emergency Contacts" />
            <button
              type="button"
              onClick={() => setScreen("contacts")}
              className="text-[13px] font-semibold text-[#1E7F74] hover:underline"
            >
              Manage ({contacts.length})
            </button>
          </div>

          {quickCallContacts.length === 0 ? (
            <Card className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EAF2FB] text-[#102A43]">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-[#102A43]">Add a trusted contact</p>
                  <p className="text-[12px] text-[#486581]">Set up 1-tap calling for someone you trust.</p>
                </div>
              </div>
              <Button variant="outline" onClick={() => setScreen("contacts")} className="!min-h-[38px] !px-3 !text-[13px]">
                Add
              </Button>
            </Card>
          ) : (
            <div className="space-y-2">
              {quickCallContacts.map((c) => (
                <Card key={c.id} className="flex items-center justify-between gap-3 !py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={c.name} size={38} />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-[#102A43]">{c.name}</p>
                      <p className="truncate text-[12px] text-[#486581]">{c.phone}</p>
                    </div>
                  </div>
                  <a
                    href={`tel:${c.phone.replace(/\s+/g, "")}`}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#102A43] px-3.5 text-[13px] font-semibold text-white hover:bg-[#17365D]"
                    aria-label={`Call ${c.name}`}
                  >
                    <Phone className="h-3.5 w-3.5" /> Call
                  </a>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Safety Tips Carousel Card */}
        <Card className="space-y-2.5 border-[#C5DCF5] bg-[#EAF2FB]/60">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#102A43]">
              <Lightbulb className="h-4 w-4 text-[#1E7F74]" /> Safety Tip · {currentTip.tag}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTipIndex((tipIndex - 1 + SAFETY_TIPS.length) % SAFETY_TIPS.length)}
                className="grid h-7 w-7 place-items-center rounded-lg bg-white text-[#102A43] border border-[#D9E2EC]"
                aria-label="Previous safety tip"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setTipIndex((tipIndex + 1) % SAFETY_TIPS.length)}
                className="grid h-7 w-7 place-items-center rounded-lg bg-white text-[#102A43] border border-[#D9E2EC]"
                aria-label="Next safety tip"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <p className="text-[15px] font-bold text-[#102A43]">{currentTip.title}</p>
          <p className="text-[13px] leading-relaxed text-[#486581]">{currentTip.summary}</p>
        </Card>

        {/* Quick links to Support, Learn, and Safety Coach */}
        <section>
          <SectionTitle kicker="Resources" title="Support & Guidance" />
          <div className="grid grid-cols-3 gap-2.5">
            <Card onClick={() => setScreen("support")} className="!p-3 text-center">
              <HeartHandshake className="mx-auto h-5 w-5 text-[#1E7F74]" />
              <p className="mt-2 text-[13px] font-semibold text-[#102A43]">Support</p>
              <p className="text-[11px] text-[#486581]">DV &amp; Legal</p>
            </Card>
            <Card onClick={() => setScreen("learn")} className="!p-3 text-center">
              <BookOpen className="mx-auto h-5 w-5 text-[#102A43]" />
              <p className="mt-2 text-[13px] font-semibold text-[#102A43]">Learn</p>
              <p className="text-[11px] text-[#486581]">Free lessons</p>
            </Card>
            <Card onClick={() => setScreen("coach")} className="!p-3 text-center">
              <MessageCircle className="mx-auto h-5 w-5 text-[#239B68]" />
              <p className="mt-2 text-[13px] font-semibold text-[#102A43]">Coach</p>
              <p className="text-[11px] text-[#486581]">Safety Q&amp;A</p>
            </Card>
          </div>
        </section>

        {/* Non-intrusive PWA Install Banner (never pushes SOS down) */}
        <InstallPWABanner />
      </div>
    </div>
  );
}
