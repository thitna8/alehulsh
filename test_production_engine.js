import assert from "node:assert/strict";
import backend, {
  acceptRequest,
  cancelRequest,
  completeRequest,
  createRequest,
  getDispatches,
  getLocation,
  registerDevice,
  setAvailability,
  setEmergencyContacts,
  setServerUrl,
  signIn,
  signOutUser,
  updateLocation,
  watchLocation,
  watchOffers
} from "./backend.local.js";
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
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  setServerUrl(baseUrl);

  try {
    console.log("=== Alehulish Production SOS Engine Tests ===");

    // Register push/VoIP tokens for helpers
    await signIn(HELPER1_EMAIL, PASSWORD);
    await setAvailability("available", { lat: 9.03, lng: 38.74 });
    await registerDevice({ platform: "ios", voipToken: "voip-pushkit-helper1-token-abc" });
    await signOutUser();

    await signIn(HELPER2_EMAIL, PASSWORD);
    await setAvailability("available", { lat: 9.1, lng: 38.8 });
    await registerDevice({ platform: "android", pushToken: "fcm-high-priority-helper2-token-xyz" });
    await signOutUser();

    // ------------------------------------------------------------------------
    // Test 1: Server-side timers & matching survive woman client disconnect
    // ------------------------------------------------------------------------
    console.log("\nTest 1: Server-side rotation, fallback & emergency alerts survive client disconnect");
    await signIn(WOMAN_EMAIL, PASSWORD);
    await setEmergencyContacts([
      { name: "Tigist (Sister)", phone: "+251911000001", channel: "both" }
    ]);

    const req1 = await createRequest(WOMAN_LOC, {
      serverManaged: true,
      offerTimeoutMs: 110,
      fallbackTimeoutMs: 260,
      contactAlertDelayMs: 60
    });
    assert.equal(req1.serverManaged, true);
    assert.equal(req1.offeredHelperId, "helper-1");
    // Simulate woman's phone battery dying / disconnecting immediately
    await signOutUser();

    // Helper 2 listens for server-driven rotation from helper-1 -> helper-2
    await signIn(HELPER2_EMAIL, PASSWORD);
    let h2SawOffer = false;
    const unsubH2 = watchOffers((offers) => {
      if (offers.some((o) => o.id === req1.id)) h2SawOffer = true;
    });
    await waitFor(() => h2SawOffer);
    console.log("  [PASS] Server rotated offer to helper-2 even after woman disconnected");
    unsubH2();

    // Check helper-2 FCM push dispatch contains approxLocation only, never exact lat/lng
    const h2Dispatches = await getDispatches();
    const h2Push = h2Dispatches.find((d) => d.kind === "helper_push" && d.requestId === req1.id);
    assert.ok(h2Push, "helper-2 push dispatch should be recorded");
    assert.equal(h2Push.targets[0].channel, "fcm_high_priority");
    assert.equal(h2Push.payload.approxLocation.lat, 9.03);
    assert.equal(h2Push.payload.lat, undefined);
    console.log("  [PASS] FCM push dispatched without leaking exact coordinates");
    await signOutUser();

    // Wait for server-managed rotation to exhaust helpers & trigger fallback + emergency alert
    await new Promise((r) => setTimeout(r, 220));
    await signIn(WOMAN_EMAIL, PASSWORD);
    const womanDispatches = await getDispatches();
    const contactAlert = womanDispatches.find(
      (d) => d.kind === "emergency_contact_alert" && d.requestId === req1.id
    );
    assert.ok(contactAlert, "Emergency contact SMS/Voice alert should fire after countdown");
    assert.ok(contactAlert.trackingPath.startsWith("/api/track/"));

    // Verify temporary tracking link works while active, then returns 410 after cancel
    const trackRes = await fetch(`${baseUrl}${contactAlert.trackingPath}`);
    assert.equal(trackRes.status, 200);
    const trackData = await trackRes.json();
    assert.equal(trackData.requestId, req1.id);
    console.log("  [PASS] Emergency contact alert sent with live temporary tracking link");

    await cancelRequest(req1.id);
    const revokedTrackRes = await fetch(`${baseUrl}${contactAlert.trackingPath}`);
    assert.equal(revokedTrackRes.status, 410);
    console.log("  [PASS] Cancelling SOS immediately revoked temporary tracking link (HTTP 410)");
    await signOutUser();

    // ------------------------------------------------------------------------
    // Test 2: Live GPS streaming while accepted + auto-purge on complete/cancel
    // ------------------------------------------------------------------------
    console.log("\nTest 2: Live GPS streaming while accepted & auto-purge on completion");
    await signIn(WOMAN_EMAIL, PASSWORD);
    const req2 = await createRequest(WOMAN_LOC, {
      serverManaged: true,
      offerTimeoutMs: 5000,
      fallbackTimeoutMs: 10000,
      contactAlertDelayMs: 5000
    });
    assert.equal(req2.offeredHelperId, "helper-1");
    await signOutUser();

    // Helper 1 accepts and subscribes to live location stream
    const h1Login = await fetch(`${baseUrl}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: HELPER1_EMAIL, password: PASSWORD })
    }).then((r) => r.json());

    await fetch(`${baseUrl}/api/requests/${req2.id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${h1Login.token}` },
      body: "{}"
    });

    // Helper 1 connects to live location stream via backend.local.js
    await signIn(HELPER1_EMAIL, PASSWORD);
    const receivedCoords = [];
    let streamError = null;
    const unsubLoc = watchLocation(
      req2.id,
      (loc) => receivedCoords.push(loc),
      (err) => {
        streamError = err;
      }
    );
    await waitFor(() => receivedCoords.length >= 1);
    assert.equal(receivedCoords[0].lat, WOMAN_LOC.lat);

    // Woman streams a new GPS fix via direct session
    const wLogin = await fetch(`${baseUrl}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: WOMAN_EMAIL, password: PASSWORD })
    }).then((r) => r.json());

    const moved = { lat: 9.0355, lng: 38.7488 };
    const updRes = await fetch(`${baseUrl}/api/requests/${req2.id}/location`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${wLogin.token}` },
      body: JSON.stringify({ location: moved })
    });
    assert.equal(updRes.status, 200);

    await waitFor(() => receivedCoords.some((c) => c.lat === moved.lat && c.lng === moved.lng));
    console.log("  [PASS] Accepted helper received real-time GPS stream update");

    // Woman completes SOS -> exact location purged & helper stream terminated
    const completeRes = await fetch(`${baseUrl}/api/requests/${req2.id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${wLogin.token}` },
      body: "{}"
    });
    assert.equal(completeRes.status, 200);

    await waitFor(() => streamError !== null);
    assert.equal(streamError.code, "permission-denied");
    unsubLoc();
    await signOutUser();

    // Verify exact location was purged even for woman read after completion
    await signIn(WOMAN_EMAIL, PASSWORD);
    const purgedLoc = await getLocation(req2.id);
    assert.equal(purgedLoc, null);
    console.log("  [PASS] Exact location auto-purged & helper stream revoked on completion");
    await signOutUser();

    // ------------------------------------------------------------------------
    // Test 3: Race-condition lock (concurrent accept vs cancel)
    // ------------------------------------------------------------------------
    console.log("\nTest 3: Per-request mutex serializes concurrent accept vs cancel");
    await signIn(WOMAN_EMAIL, PASSWORD);
    const req3 = await createRequest(WOMAN_LOC);
    await signOutUser();

    const w3 = await fetch(`${baseUrl}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: WOMAN_EMAIL, password: PASSWORD })
    }).then((r) => r.json());
    const h3 = await fetch(`${baseUrl}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: HELPER1_EMAIL, password: PASSWORD })
    }).then((r) => r.json());

    const [rAccept, rCancel] = await Promise.all([
      fetch(`${baseUrl}/api/requests/${req3.id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${h3.token}` },
        body: "{}"
      }),
      fetch(`${baseUrl}/api/requests/${req3.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${w3.token}` },
        body: "{}"
      })
    ]);
    assert.equal(rCancel.status, 200);
    // Because cancel ran after or before accept under lock, final state must be cancelled & location denied
    const postRaceLoc = await fetch(`${baseUrl}/api/requests/${req3.id}/location`, {
      headers: { Authorization: `Bearer ${h3.token}` }
    });
    assert.equal(postRaceLoc.status, 403);
    console.log(`  [PASS] Concurrent accept (${rAccept.status}) & cancel (${rCancel.status}) serialized cleanly with location locked (403)`);

    console.log("\nALL 3 PRODUCTION SOS ENGINE TEST SUITES PASSED!");
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("\nPRODUCTION ENGINE TEST FAILED:", err);
  process.exit(1);
});
