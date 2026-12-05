/**
 * Voice Trigger Service (Layer A: PWA On-Device Web Speech + WakeLock + MediaSession
 * + Layer B: Native Capacitor Bridge Interface for future ForegroundService).
 *
 * Ports wake-word matching from public/sos-flow.js and public/voice-sos.js.
 */
import type { VoiceLanguage } from "../types";
import { apiClient } from "./apiClient";

export const SPEECH_LANG_CODES: Record<VoiceLanguage, string> = {
  en: "en-US",
  am: "am-ET",
  om: "om-ET",
  ti: "ti-ET",
};

export const VOICE_LANGUAGE_LABELS: Record<VoiceLanguage, string> = {
  en: "English",
  am: "Amharic (አማርኛ)",
  om: "Afaan Oromo",
  ti: "Tigrigna (ትግርኛ)",
};

export const MULTILINGUAL_WAKE_PHRASES: Record<VoiceLanguage, string[]> = {
  en: ["help me"],
  am: ["እርዱኝ", "አለሁልሽ", "irdugn", "erdugn"],
  om: ["na gargaaraa", "na gargaari", "gargaarsa"],
  ti: ["ሓግዙኒ", "hagzuni", "hgizuni"],
};

export function normalizeSpeechText(text: string): string {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesVoiceTrigger(transcript: string, phrase: string | string[] = "help me"): boolean {
  if (typeof transcript !== "string") return false;
  const normalized = normalizeSpeechText(transcript);
  if (!normalized) return false;
  const candidates = Array.isArray(phrase) ? phrase : [phrase];
  return candidates.some((item) => {
    const target = normalizeSpeechText(item);
    return Boolean(target) && normalized.includes(target);
  });
}

export interface WakeWordMatch {
  matched: boolean;
  matchedPhrase: string | null;
  matchedLanguage: VoiceLanguage | null;
  source: "custom_phrase" | "wake_word" | null;
}

export function matchMultilingualWakeWord(
  transcript: string,
  { language = "en", customPhrase = "" }: { language?: VoiceLanguage; customPhrase?: string } = {}
): WakeWordMatch {
  const langPhrases = MULTILINGUAL_WAKE_PHRASES[language] || MULTILINGUAL_WAKE_PHRASES.en;
  const targets: Array<{ phrase: string; source: "custom_phrase" | "wake_word"; language: VoiceLanguage }> = [
    ...(customPhrase.trim() ? [{ phrase: customPhrase.trim(), source: "custom_phrase" as const, language }] : []),
    ...langPhrases.map((p) => ({ phrase: p, source: "wake_word" as const, language })),
    ...MULTILINGUAL_WAKE_PHRASES.en.map((p) => ({ phrase: p, source: "wake_word" as const, language: "en" as const })),
  ];

  for (const entry of targets) {
    if (matchesVoiceTrigger(transcript, entry.phrase)) {
      return {
        matched: true,
        matchedPhrase: entry.phrase,
        matchedLanguage: entry.language,
        source: entry.source,
      };
    }
  }
  return { matched: false, matchedPhrase: null, matchedLanguage: null, source: null };
}

export type VoiceEngineStatus =
  | "off"
  | "listening"
  | "verifying"
  | "unsupported"
  | "insecure_origin"
  | "blocked"
  | "error";

export interface SpeechSupportInfo {
  supported: boolean;
  isSecure: boolean;
  wakeLockSupported: boolean;
  mediaSessionSupported: boolean;
  reason: string | null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function getSpeechRecognitionSupport(): SpeechSupportInfo {
  const ctor = getSpeechCtor();
  const isSecure = typeof window !== "undefined" ? Boolean(window.isSecureContext) : false;
  const wakeLockSupported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const mediaSessionSupported = typeof navigator !== "undefined" && "mediaSession" in navigator;

  if (!ctor) {
    return {
      supported: false,
      isSecure,
      wakeLockSupported,
      mediaSessionSupported,
      reason: "On-device Web Speech API is unavailable in this browser. Use the Test Phrase button or open in Chrome/Edge.",
    };
  }

  if (!isSecure) {
    return {
      supported: true,
      isSecure: false,
      wakeLockSupported,
      mediaSessionSupported,
      reason: "Live microphone listening requires HTTPS or localhost. Use the simulated phrase test in preview.",
    };
  }

  return {
    supported: true,
    isSecure: true,
    wakeLockSupported,
    mediaSessionSupported,
    reason: null,
  };
}

export function getBackgroundLimitationNotice(): string {
  return "Browser/OS Sandbox Notice: iOS Safari and Android Chrome stop live microphone listening if the app is force-closed or your screen is locked. Keep Voice Guard open (Screen Wake Lock active) while commuting, use hardware headset Play/Pause triggers, or launch directly from the home-screen 'Emergency SOS' app shortcut.";
}

/**
 * Layer B — Native Wrapper Bridge Interface (Capacitor-ready).
 * Implement this interface when wrapping the Vite PWA in Capacitor with an Android
 * ForegroundService + Sherpa-ONNX / Porcupine or iOS SiriKit / CoreAudio entitlements.
 */
export interface VoiceTriggerBridge {
  readonly runtime: "pwa" | "capacitor-android" | "capacitor-ios";
  readonly supportsClosedAppListening: boolean;
  start(config: { language: VoiceLanguage; customPhrase: string }): Promise<boolean>;
  stop(): Promise<void>;
  simulatePhrase(spokenText?: string): WakeWordMatch;
}

export interface VoiceEnrollmentPayload {
  language: VoiceLanguage;
  customPhrase: string;
  optInAiVerification: boolean;
}

export interface VoiceAiVerificationResult {
  verified: boolean;
  confidence?: number;
  distressDetected?: boolean;
  provider?: string;
  fallbackToOnDevice?: boolean;
}

export async function fetchServerVoicePhrase(): Promise<VoiceEnrollmentPayload> {
  return apiClient.get<VoiceEnrollmentPayload>("/api/voice/phrase");
}

export async function saveServerVoicePhrase(payload: VoiceEnrollmentPayload) {
  return apiClient.post<VoiceEnrollmentPayload & { enrolled?: boolean }>("/api/voice/phrase", payload);
}

export async function verifyVoiceDistressSnippet(payload: {
  language: VoiceLanguage;
  transcriptHint: string;
  snippetAudioBase64?: string | null;
  snippetMimeType?: string;
  snippetMeta?: Record<string, unknown>;
}): Promise<VoiceAiVerificationResult> {
  return apiClient.post<VoiceAiVerificationResult>("/api/voice/verify", payload);
}

export interface VoiceListenerCallbacks {
  onPhraseDetected: (payload: WakeWordMatch & { transcript: string }) => void;
  onAiVerification?: (result: VoiceAiVerificationResult) => void;
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  onStatusChange?: (status: VoiceEngineStatus, detail: string) => void;
  onWakeLockChange?: (active: boolean) => void;
}

export function createWebVoiceTriggerBridge(callbacks: VoiceListenerCallbacks) {
  let enabled = false;
  let recognition: SpeechRecognitionLike | null = null;
  let restartTimer: number | null = null;
  let lastTriggerAt = 0;
  let wakeLockSentinel: { release: () => Promise<void> } | null = null;
  let rollingAudioChunk: Blob | null = null;
  let rollingRecorder: MediaRecorder | null = null;
  let rollingStream: MediaStream | null = null;

  let config: {
    language: VoiceLanguage;
    customPhrase: string;
    wakeLockEnabled: boolean;
    optInAiVerification: boolean;
    verifySnippetFn?: ((payload: {
      language: VoiceLanguage;
      transcriptHint: string;
      snippetAudioBase64?: string | null;
      snippetMimeType?: string;
    }) => Promise<VoiceAiVerificationResult>) | null;
  } = {
    language: "en",
    customPhrase: "",
    wakeLockEnabled: true,
    optInAiVerification: false,
    verifySnippetFn: null,
  };

  async function blobToBase64(blob: Blob | null): Promise<string | null> {
    if (!blob || typeof FileReader === "undefined") return null;
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const str = String(reader.result || "");
        const idx = str.indexOf(",");
        resolve(idx !== -1 ? str.slice(idx + 1) : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }

  function stopRollingBuffer() {
    rollingAudioChunk = null;
    if (rollingRecorder && rollingRecorder.state !== "inactive") {
      try {
        rollingRecorder.stop();
      } catch {
        // Ignore stop error
      }
    }
    rollingRecorder = null;
    if (rollingStream) {
      rollingStream.getTracks().forEach((t) => t.stop());
      rollingStream = null;
    }
  }

  async function startRollingBufferIfOptedIn() {
    if (!config.optInAiVerification) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return;
    }
    if (rollingRecorder) return;
    try {
      rollingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      rollingRecorder = new MediaRecorder(rollingStream);
      rollingRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          rollingAudioChunk = e.data;
        }
      };
      rollingRecorder.start(3000);
    } catch {
      stopRollingBuffer();
    }
  }

  async function runOptionalPostTriggerVerify(transcript: string, match: WakeWordMatch) {
    if (!config.optInAiVerification || typeof config.verifySnippetFn !== "function") return;
    try {
      const snippetAudioBase64 = await blobToBase64(rollingAudioChunk);
      const snippetMimeType = rollingAudioChunk?.type || "audio/webm";
      rollingAudioChunk = null;
      const result = await config.verifySnippetFn({
        language: match.matchedLanguage || config.language,
        transcriptHint: transcript,
        snippetAudioBase64,
        snippetMimeType,
      });
      callbacks.onAiVerification?.(result);
    } catch {
      callbacks.onAiVerification?.({ verified: true, fallbackToOnDevice: true });
    }
  }

  function getActivePhraseLabel(): string {
    if (config.customPhrase.trim()) return config.customPhrase.trim();
    const list = MULTILINGUAL_WAKE_PHRASES[config.language] || MULTILINGUAL_WAKE_PHRASES.en;
    return list[0];
  }

  async function acquireWakeLock() {
    if (!config.wakeLockEnabled || typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      callbacks.onWakeLockChange?.(false);
      return;
    }
    try {
      const wl = navigator as unknown as {
        wakeLock: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
      };
      wakeLockSentinel = await wl.wakeLock.request("screen");
      callbacks.onWakeLockChange?.(true);
    } catch {
      callbacks.onWakeLockChange?.(false);
    }
  }

  async function releaseWakeLock() {
    if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release();
      } catch {
        // Ignore
      }
      wakeLockSentinel = null;
    }
    callbacks.onWakeLockChange?.(false);
  }

  function registerMediaSessionTrigger() {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler("pause", () => {
        if (enabled) simulatePhrase(getActivePhraseLabel());
      });
      navigator.mediaSession.setActionHandler("play", () => {
        if (enabled) simulatePhrase(getActivePhraseLabel());
      });
    } catch {
      // Unsupported action on some browsers
    }
  }

  function clearMediaSessionTrigger() {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("play", null);
    } catch {
      // Ignore
    }
  }

  function triggerIfMatched(transcript: string): WakeWordMatch {
    const match = matchMultilingualWakeWord(transcript, config);
    if (!match.matched) return match;

    const now = Date.now();
    if (now - lastTriggerAt < 5_000) return { matched: false, matchedPhrase: null, matchedLanguage: null, source: null };
    lastTriggerAt = now;

    callbacks.onPhraseDetected({ ...match, transcript });
    void runOptionalPostTriggerVerify(transcript, match);
    return match;
  }

  function startSession(): boolean {
    const support = getSpeechRecognitionSupport();
    const ctor = getSpeechCtor();

    if (!support.supported || !ctor) {
      enabled = false;
      callbacks.onStatusChange?.("unsupported", support.reason || "SpeechRecognition unsupported.");
      return false;
    }
    if (!support.isSecure) {
      enabled = false;
      callbacks.onStatusChange?.("insecure_origin", support.reason || "HTTPS required.");
      return false;
    }

    try {
      recognition = new ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = SPEECH_LANG_CODES[config.language] || "en-US";

      recognition.onstart = () => {
        callbacks.onStatusChange?.(
          "listening",
          `On-device listening (${config.language.toUpperCase()}) for "${getActivePhraseLabel()}" — 0 audio uploaded.`
        );
      };

      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i]?.[0]?.transcript || "";
          if (transcript.trim()) {
            callbacks.onTranscript?.(transcript.trim(), Boolean(event.results[i]?.isFinal));
          }
          if (triggerIfMatched(transcript).matched) break;
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error || "unknown";
        if (code === "not-allowed" || code === "service-not-allowed") {
          enabled = false;
          if (restartTimer) clearTimeout(restartTimer);
          void releaseWakeLock();
          callbacks.onStatusChange?.("blocked", "Microphone permission denied. Enable mic access or use Test Phrase.");
          return;
        }
        if (code === "no-speech" || code === "aborted") return;
        callbacks.onStatusChange?.("error", `Speech engine notice: ${code}`);
      };

      recognition.onend = () => {
        if (!enabled) {
          callbacks.onStatusChange?.("off", "Voice Guard is disarmed.");
          return;
        }
        if (restartTimer) clearTimeout(restartTimer);
        restartTimer = window.setTimeout(() => {
          if (enabled) startSession();
        }, 250);
      };

      recognition.start();
      void acquireWakeLock();
      void startRollingBufferIfOptedIn();
      registerMediaSessionTrigger();
      return true;
    } catch (err) {
      enabled = false;
      callbacks.onStatusChange?.("error", err instanceof Error ? err.message : "Could not start Voice Guard.");
      return false;
    }
  }

  function start(nextConfig?: Partial<typeof config>): boolean {
    if (nextConfig) {
      config = { ...config, ...nextConfig };
    }
    if (enabled) return true;
    enabled = true;
    return startSession();
  }

  function stop(): void {
    enabled = false;
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    stopRollingBuffer();
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {
        // Ignore
      }
      recognition = null;
    }
    void releaseWakeLock();
    clearMediaSessionTrigger();
    callbacks.onStatusChange?.("off", "Voice Guard is disarmed.");
  }

  function setConfig(nextConfig: Partial<typeof config>): void {
    config = { ...config, ...nextConfig };
    if (enabled) {
      stop();
      start();
    }
  }

  function simulatePhrase(spokenText?: string): WakeWordMatch {
    const phrase = spokenText?.trim() || getActivePhraseLabel();
    callbacks.onTranscript?.(phrase, true);
    return triggerIfMatched(phrase);
  }

  return {
    runtime: "pwa" as const,
    supportsClosedAppListening: false,
    start,
    stop,
    setConfig,
    simulatePhrase,
    getActivePhraseLabel,
    isEnabled: () => enabled,
  };
}
