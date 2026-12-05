import { MULTILINGUAL_WAKE_PHRASES } from "./public/sos-flow.js";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 4_000;

/**
 * Calls Google Gemini REST API (ephemeral, zero-dependency via Node built-in fetch)
 * to verify a short buffered wake-word audio snippet and detect whispered/noisy distress
 * across English, Amharic, Afaan Oromo, Tigrigna, or a custom code phrase.
 *
 * Returns null when GEMINI_API_KEY is unset or unreachable so the caller falls back cleanly.
 */
export async function verifySnippetWithGemini({
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
  fetchImpl = globalThis.fetch,
  language = "en",
  customPhrase = "",
  transcriptHint = "",
  snippetAudioBase64 = null,
  snippetMimeType = "audio/webm",
  snippetMeta = {}
}) {
  const cleanKey = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!cleanKey || typeof fetchImpl !== "function") {
    return null;
  }

  const expectedPhrases = [
    ...(customPhrase ? [customPhrase] : []),
    ...(MULTILINGUAL_WAKE_PHRASES[language] || []),
    ...MULTILINGUAL_WAKE_PHRASES.en
  ];

  const instruction = [
    "You are an emergency voice-verification classifier for Alehulish (አለሁልሽ), a women's safety app in Ethiopia.",
    "Evaluate the provided short audio snippet and/or metadata ONLY for emergency wake-phrase verification and acoustic distress.",
    `Target language: ${language}. Expected wake phrases: ${JSON.stringify(expectedPhrases)}.`,
    transcriptHint ? `On-device transcript hint: ${JSON.stringify(transcriptHint)}.` : "",
    `Acoustic metadata: ${JSON.stringify(snippetMeta)}.`,
    "Respond strictly as a JSON object with keys:",
    '{"verified": boolean, "confidence": number (0..1), "distressDetected": boolean, "acousticMode": "whispered_distress" | "elevated_strain" | "normal", "matchedLanguage": "en" | "am" | "om" | "ti", "matchedPhrase": string | null}'
  ]
    .filter(Boolean)
    .join("\n");

  const parts = [{ text: instruction }];
  if (typeof snippetAudioBase64 === "string" && snippetAudioBase64.trim()) {
    parts.push({
      inline_data: {
        mime_type: snippetMimeType || "audio/webm",
        data: snippetAudioBase64.trim()
      }
    });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": cleanKey
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json"
        }
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS)
    });

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return null;
    }

    const parsed = JSON.parse(rawText);
    const confidence = Number.isFinite(Number(parsed.confidence))
      ? Math.max(0, Math.min(1, Number(parsed.confidence)))
      : 0.5;

    return {
      verified: Boolean(parsed.verified),
      confidence,
      distressDetected: Boolean(parsed.distressDetected),
      acousticMode: ["whispered_distress", "elevated_strain", "normal"].includes(parsed.acousticMode)
        ? parsed.acousticMode
        : "normal",
      noisyBackgroundHandled: Boolean(snippetMeta.noisyBackground),
      matchedLanguage: ["en", "am", "om", "ti"].includes(parsed.matchedLanguage)
        ? parsed.matchedLanguage
        : language,
      matchedPhrase: typeof parsed.matchedPhrase === "string" ? parsed.matchedPhrase : null,
      source: "gemini_multimodal",
      provider: `gemini:${model}`,
      audioDiscarded: true,
      rawAudioStored: false
    };
  } catch {
    return null;
  }
}
