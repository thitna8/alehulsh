import { useEffect, useRef, useState, useCallback } from "react";
import { VOICE_COUNTDOWN_MS } from "../constants";
import { setVoiceGuard, triggerSOS, useAppState } from "../lib/store";
import { getAuthToken, isLiveApiEnabled } from "../services/apiClient";
import {
  createWebVoiceTriggerBridge,
  getSpeechRecognitionSupport,
  verifyVoiceDistressSnippet,
  type VoiceAiVerificationResult,
  type VoiceEngineStatus,
  type WakeWordMatch,
} from "../services/voiceTrigger";

export function useVoiceSOS() {
  const { voiceGuard } = useAppState();
  const [engineStatus, setEngineStatus] = useState<VoiceEngineStatus>("off");
  const [statusDetail, setStatusDetail] = useState<string>("Voice Guard is disarmed.");
  const [lastTranscript, setLastTranscript] = useState<string>("");
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const [countdownRemainingMs, setCountdownRemainingMs] = useState<number>(0);
  const [matchedInfo, setMatchedInfo] = useState<(WakeWordMatch & { transcript: string }) | null>(null);
  const [aiVerification, setAiVerification] = useState<VoiceAiVerificationResult | null>(null);

  const bridgeRef = useRef<ReturnType<typeof createWebVoiceTriggerBridge> | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const countdownDeadlineRef = useRef<number | null>(null);

  const cancelVoiceCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    countdownDeadlineRef.current = null;
    setCountdownRemainingMs(0);
    setMatchedInfo(null);
    setAiVerification(null);
  }, []);

  const startVoiceCountdown = useCallback(
    (payload: WakeWordMatch & { transcript: string }) => {
      cancelVoiceCountdown();
      setMatchedInfo(payload);
      const deadline = Date.now() + VOICE_COUNTDOWN_MS;
      countdownDeadlineRef.current = deadline;
      setCountdownRemainingMs(VOICE_COUNTDOWN_MS);

      countdownTimerRef.current = window.setInterval(() => {
        const rem = Math.max(0, (countdownDeadlineRef.current ?? 0) - Date.now());
        setCountdownRemainingMs(rem);
        if (rem <= 0) {
          cancelVoiceCountdown();
          void triggerSOS("voice");
        }
      }, 100);
    },
    [cancelVoiceCountdown]
  );

  useEffect(() => {
    const bridge = createWebVoiceTriggerBridge({
      onPhraseDetected: (payload) => {
        startVoiceCountdown(payload);
      },
      onAiVerification: (res) => {
        setAiVerification(res);
      },
      onTranscript: (transcript) => {
        setLastTranscript(transcript);
      },
      onStatusChange: (status, detail) => {
        setEngineStatus(status);
        setStatusDetail(detail);
      },
      onWakeLockChange: (active) => {
        setWakeLockActive(active);
      },
    });
    bridgeRef.current = bridge;

    return () => {
      bridge.stop();
      cancelVoiceCountdown();
    };
  }, [startVoiceCountdown, cancelVoiceCountdown]);

  // Sync armed state & config (including post-trigger AI verification fn) into bridge
  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    const liveVerify =
      isLiveApiEnabled() && getAuthToken()
        ? verifyVoiceDistressSnippet
        : async (payload: { language: string; transcriptHint: string }) => ({
            verified: true,
            distressDetected: true,
            provider: "demo-on-device",
            transcriptHint: payload.transcriptHint,
          });

    bridge.setConfig({
      language: voiceGuard.language,
      customPhrase: voiceGuard.customPhrase,
      wakeLockEnabled: voiceGuard.wakeLockEnabled,
      optInAiVerification: voiceGuard.optInAiVerification,
      verifySnippetFn: liveVerify,
    });
    if (voiceGuard.armed && !bridge.isEnabled()) {
      const ok = bridge.start({
        language: voiceGuard.language,
        customPhrase: voiceGuard.customPhrase,
        wakeLockEnabled: voiceGuard.wakeLockEnabled,
        optInAiVerification: voiceGuard.optInAiVerification,
        verifySnippetFn: liveVerify,
      });
      if (!ok) {
        setVoiceGuard({ armed: false });
      }
    } else if (!voiceGuard.armed && bridge.isEnabled()) {
      bridge.stop();
    }
  }, [
    voiceGuard.armed,
    voiceGuard.language,
    voiceGuard.customPhrase,
    voiceGuard.wakeLockEnabled,
    voiceGuard.optInAiVerification,
  ]);

  const toggleArmed = useCallback(() => {
    setVoiceGuard({ armed: !voiceGuard.armed });
  }, [voiceGuard.armed]);

  const simulatePhrase = useCallback((customText?: string) => {
    return bridgeRef.current?.simulatePhrase(customText);
  }, []);

  const support = getSpeechRecognitionSupport();

  return {
    voiceGuard,
    engineStatus,
    statusDetail,
    lastTranscript,
    wakeLockActive,
    countdownRemainingMs,
    countdownActive: countdownRemainingMs > 0,
    matchedInfo,
    aiVerification,
    support,
    toggleArmed,
    simulatePhrase,
    cancelVoiceCountdown,
    sendImmediately: () => {
      cancelVoiceCountdown();
      void triggerSOS("voice");
    },
  };
}
