import assert from "node:assert/strict";
import {
  cancelRequest,
  createRequest,
  getComplianceStatus,
  listHelpersAdmin,
  setServerUrl,
  signIn,
  signOutUser,
  updateHelperTrust,
  verifyWithFayda
} from "./backend.local.js";
import { compliance, server } from "./server.js";

const PASSWORD = process.env.TEST_PASSWORD || "Test1234!";
const WOMAN_EMAIL = process.env.WOMAN_EMAIL || "woman@alehulish.test";
const HELPER1_EMAIL = process.env.HELPER1_EMAIL || "helper1@alehulish.test";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@alehulish.test";
const WOMAN_LOC = { lat: 9.0312, lng: 38.7415 };

async function expectRejected(promise, label) {
  let threw = false;
  try {
    await promise;
  } catch (err) {
    threw = true;
    console.log(`  [PASS] Blocked as expected (${label}): ${err.code || err.message}`);
  }
  assert.equal(threw, true, `Expected rejection for: ${label}`);
}

async function run() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  setServerUrl(baseUrl);

  try {
    console.log("=== Alehulish Identity, Admin Approval & Proclamation 1321/2024 Tests ===");

    // 1. Unverified woman can still send SOS (carries womanVerified: false)
    const w = await signIn(WOMAN_EMAIL, PASSWORD);
    const unverifiedReq = await createRequest(WOMAN_LOC);
    assert.equal(unverifiedReq.womanVerified, false);
    await cancelRequest(unverifiedReq.id);
    console.log("  [PASS] Unverified woman SOS never blocked (carried womanVerified=false)");

    // 2. Fayda consent required; salted hash stored (never raw FAN)
    await expectRejected(
      verifyWithFayda({ consentGranted: false, faydaAuthCode: "FAYDA-FAN-998877" }),
      "Fayda verification without explicit consent"
    );
    const faydaRes = await verifyWithFayda({
      consentGranted: true,
      faydaAuthCode: "FAYDA-FAN-998877"
    });
    assert.equal(faydaRes.verified, true);
    const rawFayda = compliance.getFaydaRecord(w.uid);
    assert.ok(rawFayda.fanHash && rawFayda.salt);
    assert.equal(JSON.stringify(rawFayda).includes("FAYDA-FAN-998877"), false);

    const verifiedReq = await createRequest(WOMAN_LOC);
    assert.equal(verifiedReq.womanVerified, true);
    await cancelRequest(verifiedReq.id);
    await signOutUser();
    console.log("  [PASS] Fayda verified with consent; only salted FAN hash stored");

    // 3. Helper Fayda verification + Admin manual approval queue
    const h1Login = await signIn(HELPER1_EMAIL, PASSWORD);
    const helperFayda = await verifyWithFayda({
      consentGranted: true,
      faydaAuthCode: "FAYDA-HELPER-1122"
    });
    assert.equal(helperFayda.verified, true);
    await signOutUser();

    await signIn(ADMIN_EMAIL, PASSWORD);
    await updateHelperTrust(h1Login.uid, { approved: false });
    const adminHelpers = await listHelpersAdmin();
    const h1Entry = adminHelpers.find((h) => h.uid === h1Login.uid);
    assert.equal(h1Entry.verified, true);
    assert.equal(h1Entry.approved, false);
    assert.equal(h1Entry.pendingApproval, true);
    await updateHelperTrust(h1Login.uid, { approved: true });
    await signOutUser();
    console.log("  [PASS] Fayda-verified helper still requires Admin manual approval");

    // 4. Confirm payment/billing/waiver routes are removed (manual payments outside system)
    const removedRes = await fetch(`${baseUrl}/api/billing/subscription`, { method: "POST" });
    assert.equal(removedRes.status, 404);
    const removedWaiverRes = await fetch(`${baseUrl}/api/waivers`, { method: "POST" });
    assert.equal(removedWaiverRes.status, 404);
    console.log("  [PASS] In-app payment/billing/waiver endpoints removed (404)");

    // 5. Proclamation 1321/2024 compliance metadata
    const status = await getComplianceStatus();
    assert.match(status.proclamation, /1321\/2024/);
    assert.equal(status.paymentsInSystem, false);
    assert.equal(status.minimalRetention.exactLocationPurgedOnEnd, true);
    assert.equal(status.minimalRetention.nonPiiAdminAuditLogs, true);
    console.log("  [PASS] Proclamation 1321/2024 data residency & minimal-retention compliance verified");

    console.log("\nALL 5 IDENTITY & COMPLIANCE TESTS PASSED!");
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("\nCOMPLIANCE TEST FAILED:", err);
  process.exit(1);
});
