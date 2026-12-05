import assert from "node:assert/strict";
import backend, { setServerUrl } from "./backend.local.js";
import { createSosFlowController, matchesVoiceTrigger } from "./public/sos-flow.js";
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

async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  setServerUrl(baseUrl);

  try {
    console.log("=== Alehulish Voice SOS & Timer Flow Tests ===");

    // 1. Voice phrase matching
    assert.equal(matchesVoiceTrigger("help me"), true);
    assert.equal(matchesVoiceTrigger("Please, HELP ME right now!"), true);
    assert.equal(matchesVoiceTrigger("I am fine thank you"), false);
    console.log("  [PASS] Voice phrase matcher detects 'help me' accurately");

    // Ensure both helpers are available
    await backend.signIn(HELPER1_EMAIL, PASSWORD);
    await backend.setAvailability("available", { lat: 9.03, lng: 38.74 });
    await backend.signOutUser();

    await backend.signIn(HELPER2_EMAIL, PASSWORD);
    await backend.setAvailability("available", { lat: 9.1, lng: 38.8 });
    await backend.signOutUser();

    await backend.signIn(WOMAN_EMAIL, PASSWORD);

    // 2. Voice countdown cancelled before firing -> no request created
    let createCalls = 0;
    const wrappedBackend = {
      ...backend,
      createRequest: async (loc) => {
        createCalls += 1;
        return backend.createRequest(loc);
      }
    };

    const controller1 = createSosFlowController({
      backend: wrappedBackend,
      getLocationCoords: async () => WOMAN_LOC,
      voiceCountdownMs: 120,
      offerTimeoutMs: 120,
      fallbackTimeoutMs: 500
    });

    controller1.triggerVoiceCountdown();
    assert.equal(controller1.getState().phase, "voice_countdown");
    await new Promise((r) => setTimeout(r, 40));
    await controller1.cancel();
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(createCalls, 0, "Cancelled voice countdown must not fire createRequest");
    assert.equal(controller1.getState().phase, "cancelled");
    controller1.destroy();
    console.log("  [PASS] Cancelling during 5s voice countdown aborts SOS before sending");

    // 3. Voice countdown completes -> 10s per-helper timeout advances helper-1 -> helper-2 -> none (prompt call)
    const controller2 = createSosFlowController({
      backend: wrappedBackend,
      getLocationCoords: async () => WOMAN_LOC,
      voiceCountdownMs: 80,
      offerTimeoutMs: 120,
      fallbackTimeoutMs: 1000
    });

    controller2.triggerVoiceCountdown();
    await waitFor(() => controller2.getState().phase === "active");
    assert.equal(controller2.getState().offeredHelperId, "helper-1");
    console.log("  [PASS] Voice countdown completed -> SOS created & offered to helper-1");

    await waitFor(() => controller2.getState().offeredHelperId === "helper-2");
    console.log("  [PASS] Per-helper timeout automatically advanced offer to helper-2");

    await waitFor(() => controller2.getState().phase === "none");
    assert.equal(controller2.getState().shouldPromptCall, true);
    controller2.destroy();
    console.log("  [PASS] Exhausted helpers set phase='none' and shouldPromptCall=true");

    // 4. 60s overall fallback timer prompts to call even if still cycling
    const controller3 = createSosFlowController({
      backend,
      getLocationCoords: async () => WOMAN_LOC,
      voiceCountdownMs: 50,
      offerTimeoutMs: 300,
      fallbackTimeoutMs: 120
    });
    await controller3.triggerSosNow();
    await waitFor(() => controller3.getState().shouldPromptCall === true);
    assert.equal(controller3.getState().phase, "active");
    await controller3.cancel();
    controller3.destroy();
    console.log("  [PASS] 60s fallback timer triggers direct-call prompt");

    // 5. Helper accepts via concurrent session -> controller transitions to accepted -> woman cancels
    const controller4 = createSosFlowController({
      backend,
      getLocationCoords: async () => WOMAN_LOC,
      voiceCountdownMs: 50,
      offerTimeoutMs: 1000,
      fallbackTimeoutMs: 2000
    });
    const reqId = await controller4.triggerSosNow();
    assert.equal(controller4.getState().offeredHelperId, "helper-1");

    // Simulate second phone signing in as helper-1 and accepting
    const h1Login = await fetch(`${baseUrl}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: HELPER1_EMAIL, password: PASSWORD })
    }).then((r) => r.json());

    const acceptRes = await fetch(`${baseUrl}/api/requests/${reqId}/accept`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${h1Login.token}`
      },
      body: "{}"
    });
    assert.equal(acceptRes.status, 200);

    await waitFor(() => controller4.getState().phase === "accepted");
    assert.equal(controller4.getState().acceptedHelperId, "helper-1");
    console.log("  [PASS] Woman SOS controller updated live to 'accepted' when helper-1 accepted");

    await controller4.cancel();
    assert.equal(controller4.getState().phase, "cancelled");
    const locAfterCancel = await fetch(`${baseUrl}/api/requests/${reqId}/location`, {
      headers: { Authorization: `Bearer ${h1Login.token}` }
    });
    assert.equal(locAfterCancel.status, 403);
    console.log("  [PASS] Cancel anytime revoked helper-1 exact location access (HTTP 403)");

    controller4.destroy();
    await backend.signOutUser();

    console.log("\nALL 5 VOICE & SOS FLOW INTEGRATION TESTS PASSED!");
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("\nFLOW TEST FAILED:", err);
  process.exit(1);
});
