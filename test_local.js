import assert from "node:assert/strict";
import backendDefault, {
  acceptRequest,
  cancelRequest,
  createRequest,
  declineRequest,
  getLocation,
  listHelpersAdmin,
  listReports,
  offerNext,
  reportHelper,
  resolveReport,
  setAvailability,
  setServerUrl,
  signIn,
  signOutUser,
  updateHelperTrust,
  watchOffers,
  watchRequest
} from "./backend.local.js";
import { server } from "./server.js";

const PASSWORD = process.env.TEST_PASSWORD || "Test1234!";
const WOMAN_EMAIL = process.env.WOMAN_EMAIL || "woman@alehulish.test";
const HELPER1_EMAIL = process.env.HELPER1_EMAIL || "helper1@alehulish.test";
const HELPER2_EMAIL = process.env.HELPER2_EMAIL || "helper2@alehulish.test";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@alehulish.test";

const WOMAN_EXACT_LOCATION = { lat: 9.0312, lng: 38.7415 };
const HELPER1_LOCATION = { lat: 9.03, lng: 38.74 };
const HELPER2_LOCATION = { lat: 9.10, lng: 38.80 };

async function expectRejected(promise, label) {
  let threw = false;
  try {
    await promise;
  } catch (err) {
    threw = true;
    console.log(`  [PASS] Blocked as expected (${label}): ${err.code || err.message}`);
  }
  assert.equal(threw, true, `Expected failure for: ${label}`);
}

async function waitFor(predicate, timeoutMs = 1500) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error("Timed out waiting for real-time condition.");
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

async function runTests() {
  // Start local server on an ephemeral port for isolated testing
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  setServerUrl(`http://127.0.0.1:${address.port}`);

  try {
    console.log("=== Alehulish Local Zero-Install Server & Privacy Tests ===");

    // Verify API parity with backend.js default export
    const expectedFunctions = [
      "signIn",
      "signOutUser",
      "setAvailability",
      "createRequest",
      "watchRequest",
      "watchOffers",
      "acceptRequest",
      "declineRequest",
      "offerNext",
      "cancelRequest",
      "getLocation"
    ];
    for (const fnName of expectedFunctions) {
      assert.equal(typeof backendDefault[fnName], "function", `Missing default export: ${fnName}`);
    }

    // 1. Setup helpers & sign in
    const h1 = await signIn(HELPER1_EMAIL, PASSWORD);
    assert.equal(h1.role, "helper");
    await setAvailability("available", HELPER1_LOCATION);
    await signOutUser();

    const h2 = await signIn(HELPER2_EMAIL, PASSWORD);
    assert.equal(h2.role, "helper");
    await setAvailability("available", HELPER2_LOCATION);
    await signOutUser();

    // Test 1: Nearest helper receives the request + watchRequest/watchOffers work
    console.log("\nTest 1: Nearest helper receives the request");
    const w = await signIn(WOMAN_EMAIL, PASSWORD);
    assert.equal(w.role, "woman");

    const req1 = await createRequest(WOMAN_EXACT_LOCATION);
    assert.equal(req1.status, "offered");
    assert.equal(req1.offeredHelperId, h1.uid, "Nearest helper (helper1) should be offered first");
    console.log(`  [PASS] Request ${req1.id} offered to nearest helper ${h1.uid} (${req1.distanceKm} km)`);

    let watchedDoc = null;
    const unsubReq = watchRequest(req1.id, (data) => {
      watchedDoc = data;
    });
    await waitFor(() => watchedDoc?.status === "offered");
    assert.equal(watchedDoc.approxLocation.lat, 9.03);
    assert.equal(watchedDoc.approxLocation.lng, 38.74);
    assert.equal(watchedDoc.lat, undefined, "Exact lat must not leak on request snapshot");
    unsubReq();
    await signOutUser();

    // Verify watchOffers delivers to helper1, and helper1 CANNOT read exact location before accepting
    await signIn(HELPER1_EMAIL, PASSWORD);
    let receivedOffers = [];
    const unsubOffers = watchOffers((offers) => {
      receivedOffers = offers;
    });
    await waitFor(() => receivedOffers.some((o) => o.id === req1.id));
    assert.ok(receivedOffers.some((o) => o.id === req1.id), "helper1 should see the offer via watchOffers");
    unsubOffers();
    await expectRejected(getLocation(req1.id), "offered helper reading exact location before accept");

    // Test 2: Decline moves to the next helper
    console.log("\nTest 2: Decline moves offer to next helper");
    const declined = await declineRequest(req1.id);
    assert.equal(declined.status, "declined");
    await signOutUser();

    await signIn(WOMAN_EMAIL, PASSWORD);
    const nextOffer = await offerNext(req1.id, [h1.uid]);
    assert.equal(nextOffer.status, "offered");
    assert.equal(nextOffer.offeredHelperId, h2.uid, "Second helper (helper2) should receive the offer");
    console.log(`  [PASS] Request moved to next helper ${h2.uid}`);
    await signOutUser();

    // Test 3: Old offer cannot be accepted by helper1 after moving on; no helper -> "none"
    console.log("\nTest 3: Stale offer rejected & no helper gives status 'none'");
    await signIn(HELPER1_EMAIL, PASSWORD);
    await expectRejected(acceptRequest(req1.id), "helper1 accepting stale offer now offered to helper2");
    await signOutUser();

    await signIn(HELPER2_EMAIL, PASSWORD);
    await declineRequest(req1.id);
    await signOutUser();

    await signIn(WOMAN_EMAIL, PASSWORD);
    const exhausted = await offerNext(req1.id, [h1.uid, h2.uid]);
    assert.equal(exhausted.status, "none");
    assert.equal(exhausted.offeredHelperId, null);
    console.log("  [PASS] No helper remaining produced status 'none'");

    // Test 4: Cancelled offer cannot be accepted
    console.log("\nTest 4: Cancelled offer cannot be accepted");
    const req2 = await createRequest(WOMAN_EXACT_LOCATION);
    assert.equal(req2.offeredHelperId, h1.uid);
    await cancelRequest(req2.id);
    await signOutUser();

    await signIn(HELPER1_EMAIL, PASSWORD);
    await expectRejected(acceptRequest(req2.id), "helper1 accepting cancelled request");
    await signOutUser();

    // Test 5: Exact location access control (before accept, while accepted, after cancel)
    console.log("\nTest 5: Exact location isolation and cancellation revocation");
    await signIn(WOMAN_EMAIL, PASSWORD);
    const req3 = await createRequest(WOMAN_EXACT_LOCATION);
    assert.equal(req3.offeredHelperId, h1.uid);
    const womanLoc = await getLocation(req3.id);
    assert.equal(womanLoc.lat, WOMAN_EXACT_LOCATION.lat);
    assert.equal(womanLoc.lng, WOMAN_EXACT_LOCATION.lng);
    await signOutUser();

    // Unrelated helper (helper2) cannot read exact location
    await signIn(HELPER2_EMAIL, PASSWORD);
    await expectRejected(getLocation(req3.id), "unrelated helper2 reading exact location");
    await signOutUser();

    // Offered helper accepts -> can read exact location
    await signIn(HELPER1_EMAIL, PASSWORD);
    const accepted = await acceptRequest(req3.id);
    assert.equal(accepted.status, "accepted");
    const exactLoc = await getLocation(req3.id);
    assert.equal(exactLoc.lat, WOMAN_EXACT_LOCATION.lat);
    assert.equal(exactLoc.lng, WOMAN_EXACT_LOCATION.lng);
    console.log(`  [PASS] Accepted helper read exact location: (${exactLoc.lat}, ${exactLoc.lng})`);
    await signOutUser();

    // Woman cancels -> accepted helper immediately loses access
    await signIn(WOMAN_EMAIL, PASSWORD);
    await cancelRequest(req3.id);
    await signOutUser();

    await signIn(HELPER1_EMAIL, PASSWORD);
    await expectRejected(getLocation(req3.id), "helper1 reading exact location after cancel");
    await signOutUser();

    // Test 6: Real-time live SSE updates across concurrent sessions
    console.log("\nTest 6: Live SSE push updates across two concurrent clients");
    await signIn(HELPER1_EMAIL, PASSWORD);
    let liveOffers = [];
    const unsubLiveOffers = watchOffers((offers) => {
      liveOffers = offers;
    });
    // Wait for initial SSE connection to establish
    await new Promise((r) => setTimeout(r, 100));

    // Woman signs in via direct HTTP (simulating second phone) while helper1 stays subscribed
    const womanLoginRes = await fetch(`http://127.0.0.1:${address.port}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: WOMAN_EMAIL, password: PASSWORD })
    });
    const womanAuth = await womanLoginRes.json();

    const createRes = await fetch(`http://127.0.0.1:${address.port}/api/requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${womanAuth.token}`
      },
      body: JSON.stringify({ location: WOMAN_EXACT_LOCATION })
    });
    const req4 = await createRes.json();

    await waitFor(() => liveOffers.some((o) => o.id === req4.id));
    console.log(`  [PASS] Helper1 received live push offer ${req4.id} without polling`);

    // Helper2 (not offered) gets permission-denied on watchRequest
    await signOutUser();
    await signIn(HELPER2_EMAIL, PASSWORD);
    let watchError = null;
    const unsubUnauthorized = watchRequest(
      req4.id,
      () => {},
      (err) => {
        watchError = err;
      }
    );
    await waitFor(() => watchError !== null);
    assert.equal(watchError.code, "permission-denied");
    console.log(`  [PASS] Unauthorized helper2 blocked from watchRequest: ${watchError.code}`);
    unsubUnauthorized();

    unsubLiveOffers();
    await signOutUser();

    // Test 7: Report Helper -> Admin suspends -> Admin blocked from survivor exact location
    console.log("\nTest 7: Report helper, admin suspension, and admin survivor-privacy boundary");
    await signIn(WOMAN_EMAIL, PASSWORD);
    const report = await reportHelper(req3.id, h1.uid, "Unsafe behavior");
    assert.equal(report.status, "open");
    assert.equal(report.helperId, h1.uid);
    console.log(`  [PASS] Woman reported ${h1.uid} for request ${req3.id}`);
    await signOutUser();

    // Non-admin cannot access admin endpoints
    await signIn(HELPER2_EMAIL, PASSWORD);
    await expectRejected(listReports(), "helper2 reading admin reports");
    await signOutUser();

    // Admin reviews report, suspends helper1, and STILL cannot read survivor exact location
    const adminUser = await signIn(ADMIN_EMAIL, PASSWORD);
    assert.equal(adminUser.role, "admin");
    await expectRejected(getLocation(req3.id), "admin reading survivor exact location");

    const { reports: adminReports, accessLogs } = await listReports();
    assert.ok(adminReports.some((r) => r.id === report.id));
    assert.ok(accessLogs.length >= 1);

    const resolved = await resolveReport(report.id, "suspend_helper");
    assert.equal(resolved.status, "resolved");
    const helpersAdmin = await listHelpersAdmin();
    const suspendedH1 = helpersAdmin.find((h) => h.uid === h1.uid);
    assert.equal(suspendedH1?.suspended, true);
    console.log(`  [PASS] Admin suspended ${h1.uid} and verified zero access to survivor exact location`);
    await signOutUser();

    // Suspended helper1 cannot mark available and is skipped in new SOS requests
    await signIn(HELPER1_EMAIL, PASSWORD);
    await expectRejected(setAvailability("available", HELPER1_LOCATION), "suspended helper1 setting available");
    await signOutUser();

    await signIn(WOMAN_EMAIL, PASSWORD);
    const req5 = await createRequest(WOMAN_EXACT_LOCATION);
    assert.equal(req5.offeredHelperId, h2.uid, "Suspended helper1 must be skipped in favor of helper2");
    await cancelRequest(req5.id);
    await signOutUser();
    console.log(`  [PASS] Suspended helper1 skipped; request offered to ${h2.uid}`);

    // Reinstate helper1 so server state stays clean
    await signIn(ADMIN_EMAIL, PASSWORD);
    await updateHelperTrust(h1.uid, { suspended: false });
    await signOutUser();

    console.log("\nALL 7 LOCAL BACKEND & PRIVACY TESTS PASSED!");
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((err) => {
  console.error("\nTEST FAILED:", err);
  process.exit(1);
});
