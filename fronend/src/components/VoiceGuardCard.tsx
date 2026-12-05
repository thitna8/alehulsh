import { Mic, MicOff, Volume2, Info, ShieldCheck, X } from "lucide-react";
import { VOICE_COUNTDOWN_MS } from "../constants";
import { useVoiceSOS } from "../hooks/useVoiceSOS";
import { setVoiceGuard } from "../lib/store";
import {
  getBackgroundLimitationNotice,
  MULTILINGUAL_WAKE_PHRASES,
  VOICE_LANGUAGE_LABELS,
} from "../services/voiceTrigger";
import type { VoiceLanguage } from "../types";
import CountdownRing from "./CountdownRing";
import { Button, Card, Input } from "./kit";

export default function VoiceGuardCard() {
  const {
    voiceGuard,
    engineStatus,
    statusDetail,
    lastTranscript,
    wakeLockActive,
    countdownRemainingMs,
    countdownActive,
    matchedInfo,
    aiVerification,
    support,
    toggleArmed,
    simulatePhrase,
    cancelVoiceCountdown,
    sendImmediately,
  } = useVoiceSOS();

  const activeExample =
    voiceGuard.customPhrase.trim() ||
    (MULTILINGUAL_WAKE_PHRASES[voiceGuard.language] || MULTILINGUAL_WAKE_PHRASES.en)[0];

  return (
    <>
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                voiceGuard.armed ? "bg-[#E6F4F1] text-[#1E7F74]" : "bg-[#EAF2FB] text-[#102A43]"
              }`}
            >
              {voiceGuard.armed ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-[15px] font-bold text-[#102A43]">Voice Guard (Commute Mode)</h3>
                {wakeLockActive && voiceGuard.armed && (
                  <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 text-[11px] font-semibold text-[#1E7F74]">
                    Screen Awake
                  </span>
                )}
              </div>
              <p className="text-[12px] text-[#486581]">
                On-device wake word: <span className="font-semibold text-[#102A43]">"{activeExample}"</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleArmed}
            className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
              voiceGuard.armed
                ? "bg-[#1E7F74] text-white hover:bg-[#17665D]"
                : "border border-[#D9E2EC] bg-[#F8F9FA] text-[#102A43] hover:bg-[#EAF2FB]"
            }`}
          >
            {voiceGuard.armed ? "Armed" : "Arm"}
          </button>
        </div>

        {/* Language & custom phrase */}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-[#486581]">Wake-word language</span>
            <select
              value={voiceGuard.language}
              onChange={(e) => setVoiceGuard({ language: e.target.value as VoiceLanguage })}
              className="min-h-[42px] w-full rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] px-3 text-[13px] font-medium text-[#102A43] focus:border-[#1E7F74] focus:outline-none"
            >
              {(Object.keys(VOICE_LANGUAGE_LABELS) as VoiceLanguage[]).map((lang) => (
                <option key={lang} value={lang}>
                  {VOICE_LANGUAGE_LABELS[lang]}
                </option>
              ))}
            </select>
          </label>

          <Input
            label="Custom phrase (optional)"
            value={voiceGuard.customPhrase}
            onChange={(e) => setVoiceGuard({ customPhrase: e.target.value })}
            placeholder='e.g. "check the door"'
            className="!min-h-[42px] !text-[13px]"
          />
        </div>

        {/* Opt-in post-trigger acoustic distress verification */}
        <label className="flex items-center justify-between gap-3 rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] px-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-[12px] font-semibold text-[#102A43]">
              Opt-in AI distress verification (post-trigger only)
            </span>
            <span className="block text-[11px] text-[#486581]">
              Only sends a short ≤3s snippet to /api/voice/verify after wake-word match
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={voiceGuard.optInAiVerification}
            onClick={() => setVoiceGuard({ optInAiVerification: !voiceGuard.optInAiVerification })}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              voiceGuard.optInAiVerification ? "bg-[#1E7F74]" : "bg-[#D9E2EC]"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                voiceGuard.optInAiVerification ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>
        </label>

        {/* Status + instant simulated test */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F9FA] px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-[#102A43]">
              {engineStatus === "listening"
                ? statusDetail
                : !support.supported || !support.isSecure
                ? support.reason
                : statusDetail}
            </p>
            {lastTranscript && (
              <p className="mt-0.5 truncate text-[11px] text-[#627D98]">Heard: "{lastTranscript}"</p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => simulatePhrase()}
            className="!min-h-[36px] !px-3 !text-[12px]"
          >
            <Volume2 className="h-3.5 w-3.5" /> Test "{activeExample}"
          </Button>
        </div>

        {/* Honest OS / PWA Limitation Notice */}
        <div className="flex items-start gap-2 rounded-xl border border-[#D9E2EC] bg-[#EAF2FB]/60 px-3 py-2 text-[11px] leading-relaxed text-[#486581]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#102A43]" />
          <span>{getBackgroundLimitationNotice()}</span>
        </div>
      </Card>

      {/* 5-second cancelable CountdownRing modal when phrase matched */}
      {countdownActive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102A43]/70 p-5 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Voice SOS countdown"
        >
          <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-[#D9E2EC] bg-white p-6 text-center shadow-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3F2] px-3 py-1 text-[12px] font-semibold text-[#D92D20]">
              <ShieldCheck className="h-4 w-4" /> Wake phrase detected: "{matchedInfo?.matchedPhrase}"
            </span>
            {aiVerification && (
              <span className="mt-2 rounded-full bg-[#E6F4F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E7F74]">
                AI Distress Check: {aiVerification.verified ? "Verified" : "Fallback active"}
              </span>
            )}

            <div className="my-5">
              <CountdownRing
                remaining={countdownRemainingMs}
                total={VOICE_COUNTDOWN_MS}
                tone="#D92D20"
                size={184}
                label="seconds to SOS"
                caption="Cancel if accidental"
              />
            </div>

            <div className="flex w-full flex-col gap-2">
              <Button variant="emergency" full onClick={sendImmediately}>
                Send SOS Now
              </Button>
              <Button variant="outline" full onClick={cancelVoiceCountdown}>
                <X className="h-4 w-4" /> Cancel False Trigger
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
