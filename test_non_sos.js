import assert from "node:assert/strict";
import {
  ABUSE_TYPES,
  DEVICE_MONITORING_WARNING,
  DV_GUARANTEE_NOTICE,
  ETHIOPIAN_LEGAL_INFO,
  SAFETY_LESSONS,
  SAFETY_LESSONS_GUARDRAILS,
  SERVICE_DIRECTORY,
  isDirectoryEntryExpired
} from "./public/support-data.js";
import {
  PRIVATE_RECORDING_DISCLAIMER,
  createDiscretionController,
  createMemoryStorage
} from "./public/discretion.js";
import { getLabels } from "./public/i18n.js";

console.log("=== Alehulish Non-SOS Verification (DV Support, Discretion & Safety Coach) ===");

// Guard fetch to guarantee DV Support, Discretion & Safety Lessons make ZERO network requests
const originalFetch = globalThis.fetch;
let fetchCallCount = 0;
globalThis.fetch = async (...args) => {
  fetchCallCount += 1;
  throw new Error(`Unexpected network call from non-SOS module: ${args[0]}`);
};

try {
  // 1. DV Support: 100% free & zero auto-alerts
  assert.match(DV_GUARANTEE_NOTICE.summary, /no registration fee or monthly payment/i);
  assert.match(DV_GUARANTEE_NOTICE.summary, /Nothing .* ever notifies .* automatically/i);
  console.log("  [PASS] DV Support states 100% free and zero automatic alerts");

  // 2. Abuse types coverage
  const expectedAbuseIds = ["physical", "sexual", "emotional", "psychological", "economic", "controlling", "tech"];
  for (const id of expectedAbuseIds) {
    assert.ok(ABUSE_TYPES.some((a) => a.id === id), `Missing abuse type: ${id}`);
  }
  console.log(`  [PASS] All ${ABUSE_TYPES.length} abuse types present`);

  // 3. Lawyer-review note on Ethiopian Criminal Code
  assert.match(ETHIOPIAN_LEGAL_INFO.reviewStatus, /Ethiopian lawyers/i);
  assert.match(ETHIOPIAN_LEGAL_INFO.maritalRapeNotice, /excludes rape within marriage/i);
  assert.match(ETHIOPIAN_LEGAL_INFO.referralGuidance, /Service Directory/i);
  console.log("  [PASS] Ethiopian Criminal Code marital-rape exclusion + lawyer-review + help referral verified");

  // 4. Service directory metadata (contacts, hours, last-verified, expiry)
  assert.ok(SERVICE_DIRECTORY.length >= 3);
  for (const entry of SERVICE_DIRECTORY) {
    assert.ok(entry.contact, `Missing contact on ${entry.id}`);
    assert.ok(entry.hours, `Missing hours on ${entry.id}`);
    assert.match(entry.lastVerified, /^\d{4}-\d{2}-\d{2}$/, `Invalid lastVerified on ${entry.id}`);
    assert.match(entry.expiresAt, /^\d{4}-\d{2}-\d{2}$/, `Invalid expiresAt on ${entry.id}`);
  }
  assert.equal(isDirectoryEntryExpired({ expiresAt: "2020-01-01" }, new Date("2026-12-05T12:00:00Z")), true);
  assert.equal(isDirectoryEntryExpired({ expiresAt: "2027-03-05" }, new Date("2026-12-05T12:00:00Z")), false);
  console.log("  [PASS] Service directory contacts, hours, last-verified, and expiry dates verified");

  // 5. Device-monitoring warning
  assert.match(DEVICE_MONITORING_WARNING, /spyware|phone monitoring/i);
  console.log("  [PASS] Honest device-monitoring warning present");

  // 6. Discretion: App lock, neutral notifications, private manual recording, history clear
  const storage = createMemoryStorage();
  const discretion = createDiscretionController(storage);

  assert.throws(() => discretion.setPin("12"), /4 to 12 digits/);
  discretion.setPin("4321");
  assert.equal(discretion.hasPin(), true);
  assert.equal(discretion.isLocked(), false);
  discretion.lock();
  assert.equal(discretion.isLocked(), true);
  assert.equal(discretion.unlock("0000"), false);
  assert.equal(discretion.isLocked(), true);
  assert.equal(discretion.unlock("4321"), true);
  assert.equal(discretion.isLocked(), false);

  assert.equal(discretion.getNeutralNotifications(), true);
  const neutralPreview = discretion.formatNotificationPreview("checkin");
  assert.ok(!/alehulish|sos|abuse/i.test(neutralPreview.title + neutralPreview.body));

  const rec = discretion.addPrivateRecording({ label: "Incident note", mode: "note" });
  assert.equal(rec.sharedAutomatically, false);
  assert.match(PRIVATE_RECORDING_DISCLAIMER, /Never uploaded or shared automatically/i);
  assert.match(PRIVATE_RECORDING_DISCLAIMER, /Court acceptance is not promised/i);
  assert.equal(discretion.listRecordings().length, 1);

  // Verify private notes and location consent persist across controller reload
  assert.equal(discretion.hasLocationConsent(), false);
  discretion.setLocationConsent(true);
  const reloadedDiscretion = createDiscretionController(storage);
  assert.equal(reloadedDiscretion.listRecordings().length, 1);
  assert.equal(reloadedDiscretion.hasLocationConsent(), true);

  const cleared = reloadedDiscretion.clearHistory();
  assert.equal(cleared.clearedRecordings, 1);
  assert.equal(reloadedDiscretion.hasPin(), false);
  assert.equal(reloadedDiscretion.hasLocationConsent(), false);
  assert.equal(reloadedDiscretion.listRecordings().length, 0);
  console.log("  [PASS] App lock, neutral notifications, persisted notes, location consent, and history clear verified");

  // 6b. Amharic & English bilingual labels
  const amLabels = getLabels("am");
  assert.ok(/[\u1200-\u137F]/.test(amLabels.sendSosBtn), "Amharic labels should contain Ethiopic script");
  assert.ok(/[\u1200-\u137F]/.test(amLabels.quickExitBtn));
  console.log("  [PASS] Bilingual English/Amharic safety labels verified");

  // 7. Safety Lessons (5 prepared topics, escape/help first, no fighting techniques)
  assert.match(SAFETY_LESSONS_GUARDRAILS.disclaimer, /no fighting techniques/i);
  assert.match(SAFETY_LESSONS_GUARDRAILS.disclaimer, /escape and getting help first/i);
  assert.match(SAFETY_LESSONS_GUARDRAILS.disclaimer, /do not replace police, health workers, lawyers/i);

  const expectedLessonIds = ["warning-signs", "exits-distance", "using-voice", "getting-help", "after-incident"];
  assert.deepEqual(
    SAFETY_LESSONS.map((l) => l.id),
    expectedLessonIds
  );
  for (const lesson of SAFETY_LESSONS) {
    assert.ok(lesson.points.length >= 2);
    const joined = lesson.points.join(" ");
    assert.ok(!/\b(punch|kick|strike|choke|martial art)\b/i.test(joined), `Unexpected fighting advice in ${lesson.id}`);
  }
  console.log("  [PASS] All 5 prepared Safety Lessons verified (escape/help first, no fighting techniques)");

  // 8. Zero network calls guarantee
  assert.equal(fetchCallCount, 0);
  console.log("  [PASS] Zero network calls made by DV Support, Discretion, and Safety Lessons");

  console.log("\nALL 8 NON-SOS VERIFICATION CHECKS PASSED!");
} finally {
  globalThis.fetch = originalFetch;
}
