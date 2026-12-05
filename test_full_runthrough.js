import assert from "node:assert/strict";
import backend, { setServerUrl } from "./backend.local.js";
import { createSosFlowController, matchesVoiceTrigger } from "./public/sos-flow.js";
import {
  ABUSE_TYPES,
  DV_GUARANTEE_NOTICE,
  ETHIOPIAN_LEGAL_INFO,
  SAFETY_LESSONS,
  SAFETY_LESSONS_GUARDRAILS,
  SERVICE_DIRECTORY
} from "./public/support-data.js";
import { createDiscretionController, createMemoryStorage } from "./public/discretion.js";
import { server } from "./server.js";

const PASSWORD = process.env.TEST_PASSWORD || "Test1234!";
const WOMAN_EMAIL = process.env.WOMAN_EMAIL || "woman@alehulish.test";
const HELPER1_EMAIL = process.env.HELPER1_EMAIL || "helper1@alehulish.test";
const HELPER2_EMAIL = process.env.HELPER2_EMAIL || "helper2@alehulish.test";
const WOMAN_LOC = { lat: 9.0312, lng: 38.7415 };

async function waitFor(predicate, timeoutMs = 2000) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error("Timed out waiting for condition.");
    }
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function loginDirect(baseUrl, email) {
  const res = await fetch(`${baseUrl}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD })
  });
  assert.equal(res.status, 200);
  return res.json();
}

async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  setServerUrl(baseUrl);

  try {
    console.log("=== Alehulish Full 5-Scenario Demo Run-Through ===");

    // Pre-login helper sessions (simulating two helper phones on Wi-Fi)
    const h1 = await loginDirect(baseUrl, HELPER1_EMAIL);
    const h2 = await loginDirect(baseUrl, HELPER2_EMAIL);
    await backend.signIn(WOMAN_EMAIL, PASSWORD);

    // ------------------------------------------------------------------------
    // Scenario 1: Voice SOS ("help me" -> 5s cancel countdown -> SOS sent)
    // ------------------------------------------------------------------------
    console.log("\nScenario 1: Voice SOS ('help me' -> countdown -> SOS sent)");
    assert.equal(matchesVoiceTrigger("help me"), true);

    const sos = createSosFlowController({
      backend,
      getLocationCoords: async () => WOMAN_LOC,
      voiceCountdownMs: 100,
      offerTimeoutMs: 120,
      fallbackTimeoutMs: 600
    });
    sos.triggerVoiceCountdown();
    assert.equal(sos.getState().phase, "voice_countdown");
    await waitFor(() => sos.getState().phase === "active");
    const req1Id = sos.getState().requestId;
    assert.ok(req1Id);
    console.log(`  [PASS] Voice phrase started countdown and sent SOS (${req1Id})`);

    // ------------------------------------------------------------------------
    // Scenario 2: Nearest helper receives offer with approximate distance only
    // ------------------------------------------------------------------------
    console.log("\nScenario 2: Nearest helper receives offer (approx distance only)");
    assert.equal(sos.getState().offeredHelperId, h1.uid);
    assert.equal(sos.getState().distanceKm, 0.21);

    const h1LocBlocked = await fetch(`${baseUrl}/api/requests/${req1Id}/location`, {
      headers: { Authorization: `Bearer ${h1.token}` }
    });
    assert.equal(h1LocBlocked.status, 403);
    console.log("  [PASS] Nearest helper (helper-1, 0.21 km) offered; exact location blocked (HTTP 403)");

    // ------------------------------------------------------------------------
    // Scenario 3: Decline / 10s timeout -> next helper; no helper / 60s -> call prompt
    // ------------------------------------------------------------------------
    console.log("\nScenario 3: Timeout/Decline moves to next helper; no helper -> call prompt");
    // Wait for 10s offer timeout (scaled to 120ms) to auto-advance to helper-2
    await waitFor(() => sos.getState().offeredHelperId === h2.uid);
    console.log("  [PASS] Auto-advanced after offer window to helper-2");

    // Helper-2 declines -> offerNext runs -> status 'none' -> direct call prompt
    const declineRes = await fetch(`${baseUrl}/api/requests/${req1Id}/decline`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${h2.token}` },
      body: "{}"
    });
    assert.equal(declineRes.status, 200);

    await waitFor(() => sos.getState().phase === "none");
    assert.equal(sos.getState().shouldPromptCall, true);
    console.log("  [PASS] After helper-2 declined, status='none' and direct call prompt shown");
    sos.destroy();

    // ------------------------------------------------------------------------
    // Scenario 4: Accept unlocks exact location; cancel revokes & blocks late accept
    // ------------------------------------------------------------------------
    console.log("\nScenario 4: Accept unlocks exact location; cancel revokes & blocks late accept");
    const sos2 = createSosFlowController({
      backend,
      getLocationCoords: async () => WOMAN_LOC,
      voiceCountdownMs: 100,
      offerTimeoutMs: 2000,
      fallbackTimeoutMs: 5000
    });
    const req2Id = await sos2.triggerSosNow();
    assert.equal(sos2.getState().offeredHelperId, h1.uid);

    // Helper 1 accepts -> exact location unlocked
    const acceptRes = await fetch(`${baseUrl}/api/requests/${req2Id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${h1.token}` },
      body: "{}"
    });
    assert.equal(acceptRes.status, 200);
    await waitFor(() => sos2.getState().phase === "accepted");

    const h1LocOk = await fetch(`${baseUrl}/api/requests/${req2Id}/location`, {
      headers: { Authorization: `Bearer ${h1.token}` }
    });
    assert.equal(h1LocOk.status, 200);
    const { location } = await h1LocOk.json();
    assert.equal(location.lat, WOMAN_LOC.lat);
    assert.equal(location.lng, WOMAN_LOC.lng);
    console.log(`  [PASS] Accepted helper read exact location (${location.lat}, ${location.lng})`);

    // Woman cancels -> exact location revoked immediately
    await sos2.cancel();
    assert.equal(sos2.getState().phase, "cancelled");
    const h1LocRevoked = await fetch(`${baseUrl}/api/requests/${req2Id}/location`, {
      headers: { Authorization: `Bearer ${h1.token}` }
    });
    assert.equal(h1LocRevoked.status, 403);

    // Late accept on cancelled request is blocked
    const lateAccept = await fetch(`${baseUrl}/api/requests/${req2Id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${h1.token}` },
      body: "{}"
    });
    assert.equal(lateAccept.status, 409);
    console.log("  [PASS] Cancel immediately revoked location (403) and blocked late accept (409)");
    sos2.destroy();
    await backend.signOutUser();

    // ------------------------------------------------------------------------
    // Scenario 5: Quick Exit + DV Support + Safety Lessons
    // ------------------------------------------------------------------------
    console.log("\nScenario 5: Quick Exit + DV Support + Safety Lessons");
    assert.match(DV_GUARANTEE_NOTICE.summary, /no registration fee or monthly payment/i);
    assert.equal(ABUSE_TYPES.length, 7);
    assert.match(ETHIOPIAN_LEGAL_INFO.maritalRapeNotice, /excludes rape within marriage/i);
    assert.ok(SERVICE_DIRECTORY.every((d) => d.lastVerified && d.expiresAt && d.hours));
    assert.equal(SAFETY_LESSONS.length, 5);
    assert.match(SAFETY_LESSONS_GUARDRAILS.disclaimer, /no fighting techniques/i);

    const discretion = createDiscretionController(createMemoryStorage());
    discretion.setPin("1234");
    discretion.lock();
    assert.equal(discretion.unlock("1234"), true);
    discretion.addPrivateRecording({ label: "Local note", mode: "note" });
    const cleared = discretion.clearHistory();
    assert.equal(cleared.clearedRecordings, 1);
    console.log("  [PASS] DV Support, Safety Lessons, and Discretion controls verified");

    console.log("\nALL 5 FULL DEMO SCENARIOS PASSED!");
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("\nRUN-THROUGH FAILED:", err);
  process.exit(1);
});
