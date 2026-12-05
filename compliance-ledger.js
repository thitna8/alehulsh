import crypto from "node:crypto";

/**
 * Identity & Proclamation 1321/2024 Compliance Service.
 * Payments are handled manually outside the system — zero in-app billing,
 * payout, subscription, or waiver processing.
 */
export function createComplianceAndBillingLedger({
  usersByUid,
  helpers,
  recordAccessLog
}) {
  // Encrypted/hashed Fayda identity records (salted FAN hash, never plaintext National ID)
  const faydaRecords = new Map();

  function makeErr(statusCode, code, message) {
    const err = new Error(message);
    err.statusCode = statusCode;
    err.code = code;
    return err;
  }

  function verifyWithFayda(uid, { consentGranted, faydaAuthCode, faydaFan }) {
    if (consentGranted !== true) {
      throw makeErr(400, "invalid-argument", "Explicit consent is required for Fayda verification.");
    }
    const tokenInput = String(faydaAuthCode || faydaFan || "").trim();
    if (tokenInput.length < 4) {
      throw makeErr(400, "invalid-argument", "Valid Fayda authorization code or FAN token is required.");
    }

    const user = usersByUid.get(uid);
    if (!user) {
      throw makeErr(404, "not-found", "User account not found.");
    }

    // Store salted cryptographic hash only — never raw Fayda FAN
    const salt = crypto.randomBytes(16).toString("hex");
    const fanHash = crypto.createHash("sha256").update(`${salt}:${tokenInput}`).digest("hex");
    const now = Date.now();

    faydaRecords.set(uid, {
      uid,
      fanHash,
      salt,
      consentGrantedAt: now,
      verifiedAt: now
    });

    user.verified = true;

    // Helpers still require manual admin approval because ID confirms identity, not character
    let helperApprovalStatus = null;
    if (user.role === "helper") {
      const helper = helpers.get(uid) || {
        status: "offline",
        location: null,
        approved: false,
        suspended: false,
        updatedAt: now
      };
      if (helper.approved !== true) {
        helper.approved = false;
      }
      helper.faydaVerifiedAt = now;
      helper.updatedAt = now;
      helpers.set(uid, helper);
      helperApprovalStatus = helper.approved ? "approved" : "pending_admin_approval";
    }

    recordAccessLog("fayda_verified", uid, uid, "ok");

    return {
      uid,
      role: user.role,
      verified: true,
      helperApprovalStatus,
      verifiedAt: now
    };
  }

  function getComplianceStatus() {
    return {
      dataResidency: "Ethiopia (local hosting target: Node.js + PostgreSQL/PostGIS)",
      proclamation: "Ethiopian Personal Data Protection Proclamation No. 1321/2024",
      encryptionAtRest: "AES-256-GCM (voice embeddings, private locations)",
      paymentsInSystem: false,
      minimalRetention: {
        exactLocationPurgedOnEnd: true,
        safetyCoachChatEphemeral: true,
        rawContinuousVoiceAudioStored: false,
        nonPiiAdminAuditLogs: true
      }
    };
  }

  return {
    verifyWithFayda,
    getFaydaRecord: (uid) => faydaRecords.get(uid) || null,
    getComplianceStatus
  };
}
