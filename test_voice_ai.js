import assert from "node:assert/strict";
import {
  enrollVoicePhrase,
  getVoiceEnrollment,
  setServerUrl,
  signIn,
  signOutUser,
  verifyVoiceSnippet
} from "./backend.local.js";
import { matchMultilingualWakeWord } from "./public/sos-flow.js";
import { createVoiceSosListener } from "./public/voice-sos.js";
import { verifySnippetWithGemini } from "./gemini-voice-adapter.js";
import { engine, server } from "./server.js";

const PASSWORD = process.env.TEST_PASSWORD || "Test1234!";
const WOMAN_EMAIL = process.env.WOMAN_EMAIL || "woman@alehulish.test";

async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  setServerUrl(baseUrl);

  try {
    console.log("=== Alehulish Hybrid Multilingual Voice AI Tests ===");

    // 1. Multilingual offline wake-word matching (EN, AM, OM, TI + custom phrase)
    assert.equal(matchMultilingualWakeWord("Please help me!", { language: "en" }).matched, true);
    assert.equal(matchMultilingualWakeWord("እባክህ እርዱኝ", { language: "am" }).matched, true);
    assert.equal(matchMultilingualWakeWord("irdugn now", { language: "am" }).matched, true);
    assert.equal(matchMultilingualWakeWord("Maaloo na gargaaraa!", { language: "om" }).matched, true);
    assert.equal(matchMultilingualWakeWord("በጃኹም ሓግዙኒ", { language: "ti" }).matched, true);
    assert.equal(matchMultilingualWakeWord("hagzuni please", { language: "ti" }).matched, true);
    assert.equal(
      matchMultilingualWakeWord("I forgot my green umbrella today", {
        language: "am",
        customPhrase: "green umbrella"
      }).source,
      "custom_phrase"
    );
    assert.equal(matchMultilingualWakeWord("Let us drink buna tomorrow", { language: "am" }).matched, false);
    console.log("  [PASS] On-device wake matcher supports EN, Amharic, Afaan Oromo, Tigrigna & custom code phrases");

    // 2. Zero constant audio upload when optInAiVerification is false
    let localTriggerCount = 0;
    const offlineOnlyListener = createVoiceSosListener({
      language: "am",
      customPhrase: "green umbrella",
      optInAiVerification: false,
      verifySnippetFn: async () => {
        throw new Error("Backend verify must NOT be called when optInAiVerification is false");
      },
      onPhraseDetected: () => {
        localTriggerCount += 1;
      }
    });

    assert.equal(offlineOnlyListener.simulatePhrase("ordinary daily conversation"), false);
    assert.equal(localTriggerCount, 0);
    assert.equal(offlineOnlyListener.getAudioUploadCount(), 0);

    assert.equal(offlineOnlyListener.simulatePhrase("እርዱኝ"), true);
    assert.equal(localTriggerCount, 1);
    assert.equal(offlineOnlyListener.getAudioUploadCount(), 0);
    console.log("  [PASS] On-device listener triggers locally with 0 audio uploads");

    // 3. Encrypted custom phrase enrollment (never stores raw continuous audio)
    const w = await signIn(WOMAN_EMAIL, PASSWORD);

    // Raw continuous audio upload must be rejected
    const rawLogin = await fetch(`${baseUrl}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: WOMAN_EMAIL, password: PASSWORD })
    }).then((r) => r.json());

    const rawAudioAttempt = await fetch(`${baseUrl}/api/voice/phrase`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${rawLogin.token}` },
      body: JSON.stringify({ language: "am", rawAudio: "base64-continuous-mic-stream" })
    });
    assert.equal(rawAudioAttempt.status, 400);

    const enrolled = await enrollVoicePhrase({
      language: "am",
      customPhrase: "green umbrella",
      optInAiVerification: true
    });
    assert.equal(enrolled.hasEncryptedEmbedding, true);
    assert.equal(enrolled.rawAudioStored, false);
    assert.equal(enrolled.embeddingDim, 16);

    // Inspect raw server storage to confirm AES-256-GCM ciphertext at rest
    const storedRaw = engine.getRawVoiceEnrollmentRecord(w.uid);
    assert.ok(storedRaw.iv && storedRaw.authTag && storedRaw.encryptedPayload);
    assert.equal(storedRaw.rawAudioStored, false);
    assert.equal(Buffer.from(storedRaw.encryptedPayload, "base64").toString("utf8").includes("green umbrella"), false);

    const decrypted = await getVoiceEnrollment();
    assert.equal(decrypted.language, "am");
    assert.equal(decrypted.customPhrase, "green umbrella");
    assert.equal(decrypted.optInAiVerification, true);
    console.log("  [PASS] Custom phrase enrolled as AES-256-GCM encrypted embedding; raw audio rejected & never stored");

    // 4. Optional opt-in backend AI acoustic distress verification (whispered + noisy background)
    let aiVerifyResult = null;
    const hybridListener = createVoiceSosListener({
      language: "am",
      customPhrase: "green umbrella",
      optInAiVerification: true,
      verifySnippetFn: (payload) => verifyVoiceSnippet(payload),
      onAiVerification: (res) => {
        aiVerifyResult = res;
      }
    });

    hybridListener.simulatePhrase("green umbrella", {
      durationMs: 2400,
      rmsEnergy: 0.08,
      pitchVariance: 0.44,
      whispered: true,
      noisyBackground: true
    });

    await new Promise((r) => setTimeout(r, 80));
    assert.equal(hybridListener.getAudioUploadCount(), 1);
    assert.ok(aiVerifyResult);
    assert.equal(aiVerifyResult.verified, true);
    assert.equal(aiVerifyResult.distressDetected, true);
    assert.equal(aiVerifyResult.acousticMode, "whispered_distress");
    assert.equal(aiVerifyResult.audioDiscarded, true);
    assert.equal(aiVerifyResult.rawAudioStored, false);
    console.log("  [PASS] Opt-in AI acoustic distress verification handled whispered/noisy snippet & discarded audio");

    // 5. Gemini REST Audio/Multimodal adapter verification (mocked fetch + offline fallback)
    let capturedUrl = null;
    let capturedHeaders = null;
    let capturedBody = null;
    const geminiMockResult = await verifySnippetWithGemini({
      apiKey: "test-key-placeholder",
      model: "gemini-2.5-flash",
      language: "am",
      customPhrase: "green umbrella",
      transcriptHint: "እርዱኝ",
      snippetAudioBase64: "UklGRiQAAABXQVZFZm10",
      snippetMimeType: "audio/wav",
      snippetMeta: { whispered: true, noisyBackground: true },
      fetchImpl: async (url, init) => {
        capturedUrl = url;
        capturedHeaders = init.headers;
        capturedBody = JSON.parse(init.body);
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        verified: true,
                        confidence: 0.94,
                        distressDetected: true,
                        acousticMode: "whispered_distress",
                        matchedLanguage: "am",
                        matchedPhrase: "እርዱኝ"
                      })
                    }
                  ]
                }
              }
            ]
          })
        };
      }
    });
    assert.match(capturedUrl, /gemini-2\.5-flash:generateContent$/);
    assert.equal(capturedHeaders["x-goog-api-key"], "test-key-placeholder");
    assert.equal(capturedBody.contents[0].parts[1].inline_data.mime_type, "audio/wav");
    assert.equal(geminiMockResult.provider, "gemini:gemini-2.5-flash");
    assert.equal(geminiMockResult.confidence, 0.94);
    assert.equal(geminiMockResult.audioDiscarded, true);
    assert.equal(geminiMockResult.rawAudioStored, false);

    // Unset key gracefully returns null (falling back to offline engine)
    const noKeyResult = await verifySnippetWithGemini({ apiKey: "", language: "en" });
    assert.equal(noKeyResult, null);
    console.log("  [PASS] Gemini multimodal audio adapter verified (inline_data audio, JSON parsing, offline fallback)");

    await signOutUser();
    console.log("\nALL 5 HYBRID VOICE AI TESTS PASSED!");
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("\nVOICE AI TEST FAILED:", err);
  process.exit(1);
});
