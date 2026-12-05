import assert from "node:assert/strict";
import {
  acceptRequest,
  cancelRequest,
  createRequest,
  declineRequest,
  getLocation,
  offerNext,
  setAvailability,
  signIn,
  signOutUser,
  watchOffers,
  watchRequest
} from "./backend.js";

const PASSWORD = process.env.TEST_PASSWORD || "Test1234!";
const WOMAN_EMAIL = process.env.WOMAN_EMAIL || "woman@alehulish.test";
const HELPER1_EMAIL = process.env.HELPER1_EMAIL || "helper1@alehulish.test";
const HELPER2_EMAIL = process.env.HELPER2_EMAIL || "helper2@alehulish.test";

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

async function runTests() {
  console.log("=== Alehulish Backend & Security Rules Tests ===");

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

  let watchedStatus = null;
  const unsubReq = watchRequest(req1.id, (data) => {
    watchedStatus = data?.status ?? null;
  });
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(watchedStatus, "offered");
  unsubReq();
  await signOutUser();

  // Verify watchOffers delivers to helper1, and helper1 CANNOT read exact location before accepting
  await signIn(HELPER1_EMAIL, PASSWORD);
  let receivedOffers = [];
  const unsubOffers = watchOffers((offers) => {
    receivedOffers = offers;
  });
  await new Promise((r) => setTimeout(r, 400));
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

  console.log("\nALL 5 BACKEND & SECURITY TESTS PASSED!");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("\nTEST FAILED:", err);
  process.exit(1);
});
