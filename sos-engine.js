import crypto from "node:crypto";
import { matchMultilingualWakeWord } from "./public/sos-flow.js";
import { verifySnippetWithGemini } from "./gemini-voice-adapter.js";

/**
 * Production-pattern server-side SOS Engine:
 * - Per-request mutex queue to eliminate accept/decline/rotate/cancel race conditions
 * - Server-owned 10s per-helper rotation & 60s fallback timers (survives client disconnect)
 * - High-priority Push (FCM / APNs) + VoIP Wake-Up dispatcher (never leaks exact location)
 * - Live exact-location streaming while accepted + automatic purge on cancel/complete
 * - Emergency-contact auto-alert (SMS / Voice) with revocable, expiring tracking links
 */

export function createProductionSosEngine({
  helpers,
  requests,
  privateLocations,
  findNearestHelper,
  buildOfferFields,
  validateLocation,
  toApproxLocation,
  notifyAllWatchersForRequest,
  defaultOfferTimeoutMs = 10_000,
  defaultFallbackTimeoutMs = 60_000,
  defaultContactAlertDelayMs = 5_000,
  trackingLinkTtlMs = 2 * 60 * 60 * 1000
}) {
  // Per-request async lock chain (mirrors Redis SET NX / Firestore transaction serialization)
  const lockChains = new Map();

  // Registered push / VoIP device tokens: Map<uid, Array<{ platform, pushToken, voipToken, updatedAt }>>
  const deviceRegistry = new Map();

  // Pre-approved emergency contacts: Map<uid, Array<{ name, phone, channel }>>
  const emergencyContacts = new Map();

  // Revocable temporary tracking tokens: Map<token, { requestId, womanId, contactName, phone, expiresAt, revoked }>
  const trackingTokens = new Map();

  // Active live location SSE watchers: Map<requestId, Set<{ uid, res }>>
  const locationWatchers = new Map();

  // Server-owned timers per requestId: Map<requestId, { offerTimer, fallbackTimer, contactTimer }>
  const requestTimers = new Map();

  // Observable dispatch audit log (used by tests & production adapter hooks)
  const dispatchLog = [];

  // Encrypted per-user voice phrase enrollment store (never stores raw audio)
  const voiceEnrollments = new Map();
  const VALID_VOICE_LANGUAGES = new Set(["en", "am", "om", "ti"]);
  const voiceEncryptionKey = crypto
    .createHash("sha256")
    .update(process.env.VOICE_ENCRYPTION_KEY || "alehulish-local-voice-key")
    .digest();

  function buildPhraseEmbedding(phraseText, language) {
    const digest = crypto
      .createHash("sha256")
      .update(`${language}:${String(phraseText || "").toLowerCase().trim()}`)
      .digest();
    const vector = [];
    for (let i = 0; i < 16; i++) {
      vector.push(Math.round((digest[i] / 255) * 1000) / 1000);
    }
    return vector;
  }

  function encryptVoiceConfig(payloadObj) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", voiceEncryptionKey, iv);
    const plaintext = Buffer.from(JSON.stringify(payloadObj), "utf8");
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
      encryptedPayload: encrypted.toString("base64"),
      iv: iv.toString("base64"),
      authTag: authTag.toString("base64")
    };
  }

  function decryptVoiceConfig(record) {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      voiceEncryptionKey,
      Buffer.from(record.iv, "base64")
    );
    decipher.setAuthTag(Buffer.from(record.authTag, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(record.encryptedPayload, "base64")),
      decipher.final()
    ]);
    return JSON.parse(decrypted.toString("utf8"));
  }

  function enrollVoicePhrase(uid, body = {}) {
    if (body.rawAudio || body.audioBuffer || body.continuousStream) {
      const err = new Error("Raw continuous audio must never be uploaded or stored.");
      err.statusCode = 400;
      err.code = "invalid-argument";
      throw err;
    }

    const language = VALID_VOICE_LANGUAGES.has(body.language) ? body.language : "en";
    const customPhrase = typeof body.customPhrase === "string" ? body.customPhrase.trim().slice(0, 80) : "";
    const optInAiVerification = Boolean(body.optInAiVerification);

    const embedding = buildPhraseEmbedding(customPhrase || language, language);
    const encrypted = encryptVoiceConfig({
      language,
      customPhrase,
      optInAiVerification,
      embedding
    });

    const record = {
      uid,
      ...encrypted,
      phraseHash: crypto
        .createHash("sha256")
        .update(`${uid}:${language}:${customPhrase}`)
        .digest("hex"),
      language,
      optInAiVerification,
      embeddingDim: embedding.length,
      rawAudioStored: false,
      updatedAt: Date.now()
    };

    voiceEnrollments.set(uid, record);

    return {
      language,
      customPhrase,
      optInAiVerification,
      embeddingDim: record.embeddingDim,
      hasEncryptedEmbedding: true,
      rawAudioStored: false,
      updatedAt: record.updatedAt
    };
  }

  function getVoiceEnrollment(uid) {
    const record = voiceEnrollments.get(uid);
    if (!record) {
      return {
        language: "en",
        customPhrase: "",
        optInAiVerification: false,
        embeddingDim: 16,
        hasEncryptedEmbedding: false,
        rawAudioStored: false,
        updatedAt: null
      };
    }

    const decrypted = decryptVoiceConfig(record);
    return {
      language: decrypted.language,
      customPhrase: decrypted.customPhrase,
      optInAiVerification: decrypted.optInAiVerification,
      embeddingDim: record.embeddingDim,
      hasEncryptedEmbedding: true,
      rawAudioStored: false,
      updatedAt: record.updatedAt
    };
  }

  async function verifyVoiceSnippet(
    uid,
    {
      language = "en",
      transcriptHint = "",
      snippetAudioBase64 = null,
      snippetMimeType = "audio/webm",
      snippetMeta = {},
      geminiVerifier = verifySnippetWithGemini
    } = {}
  ) {
    const enrollment = getVoiceEnrollment(uid);
    const activeLang = VALID_VOICE_LANGUAGES.has(language) ? language : enrollment.language;

    // Try real Gemini Audio/Multimodal verification first when GEMINI_API_KEY is configured
    const geminiResult = await geminiVerifier({
      language: activeLang,
      customPhrase: enrollment.customPhrase,
      transcriptHint,
      snippetAudioBase64,
      snippetMimeType,
      snippetMeta
    });

    if (geminiResult) {
      return geminiResult;
    }

    // Offline / no-key fallback (for zero-internet local Wi-Fi demos)
    const match = matchMultilingualWakeWord(transcriptHint, {
      language: activeLang,
      customPhrase: enrollment.customPhrase
    });

    const whispered = Boolean(snippetMeta.whispered);
    const noisyBackground = Boolean(snippetMeta.noisyBackground);
    const rmsEnergy = Number.isFinite(Number(snippetMeta.rmsEnergy)) ? Number(snippetMeta.rmsEnergy) : 0.15;
    const pitchVariance = Number.isFinite(Number(snippetMeta.pitchVariance))
      ? Number(snippetMeta.pitchVariance)
      : 0.3;

    const distressScore =
      (match.matched ? 0.55 : 0.15) +
      (whispered ? 0.2 : 0) +
      (pitchVariance >= 0.35 ? 0.15 : 0) +
      (rmsEnergy >= 0.35 ? 0.1 : 0);

    const confidence = Math.min(0.99, Math.round(distressScore * 100) / 100);
    const distressDetected = distressScore >= 0.6;
    const acousticMode = whispered
      ? "whispered_distress"
      : pitchVariance >= 0.35 || rmsEnergy >= 0.35
        ? "elevated_strain"
        : "normal";

    // Snippet is evaluated ephemerally and immediately discarded (never stored)
    return {
      verified: match.matched || (distressDetected && noisyBackground),
      confidence,
      distressDetected,
      acousticMode,
      noisyBackgroundHandled: noisyBackground,
      matchedLanguage: match.matchedLanguage || activeLang,
      matchedPhrase: match.matchedPhrase,
      source: match.source || "acoustic_distress",
      provider: "hybrid-local-fallback",
      audioDiscarded: true,
      rawAudioStored: false
    };
  }

  function withRequestLock(requestId, fn) {
    const prev = lockChains.get(requestId) || Promise.resolve();
    const run = prev.then(fn, fn);
    const cleanup = run.catch(() => {}).finally(() => {
      if (lockChains.get(requestId) === cleanup) {
        lockChains.delete(requestId);
      }
    });
    lockChains.set(requestId, cleanup);
    return run;
  }

  function clearTimerSet(requestId) {
    const entry = requestTimers.get(requestId);
    if (!entry) return;
    if (entry.offerTimer) clearTimeout(entry.offerTimer);
    if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
    if (entry.contactTimer) clearTimeout(entry.contactTimer);
    requestTimers.delete(requestId);
  }

  function clearOfferTimerOnly(requestId) {
    const entry = requestTimers.get(requestId);
    if (entry?.offerTimer) {
      clearTimeout(entry.offerTimer);
      entry.offerTimer = null;
    }
  }

  function onRequestAccepted(requestId) {
    const entry = requestTimers.get(requestId);
    if (!entry) return;
    if (entry.offerTimer) {
      clearTimeout(entry.offerTimer);
      entry.offerTimer = null;
    }
    if (entry.fallbackTimer) {
      clearTimeout(entry.fallbackTimer);
      entry.fallbackTimer = null;
    }
  }

  function ensureTimerEntry(requestId) {
    if (!requestTimers.has(requestId)) {
      requestTimers.set(requestId, { offerTimer: null, fallbackTimer: null, contactTimer: null });
    }
    return requestTimers.get(requestId);
  }

  function registerDevice(uid, { platform, pushToken = null, voipToken = null }) {
    if (!platform || (!pushToken && !voipToken)) {
      const err = new Error("Device registration requires platform and pushToken or voipToken.");
      err.statusCode = 400;
      err.code = "invalid-argument";
      throw err;
    }
    const existing = deviceRegistry.get(uid) || [];
    const filtered = existing.filter(
      (d) => !(d.pushToken && d.pushToken === pushToken) && !(d.voipToken && d.voipToken === voipToken)
    );
    const record = {
      platform: String(platform),
      pushToken: pushToken ? String(pushToken) : null,
      voipToken: voipToken ? String(voipToken) : null,
      updatedAt: Date.now()
    };
    filtered.push(record);
    deviceRegistry.set(uid, filtered);
    return record;
  }

  function setEmergencyContacts(uid, contacts) {
    if (!Array.isArray(contacts)) {
      const err = new Error("Contacts must be an array.");
      err.statusCode = 400;
      err.code = "invalid-argument";
      throw err;
    }
    const sanitized = contacts.slice(0, 5).map((c) => {
      if (!c?.name || !c?.phone) {
        const err = new Error("Each emergency contact requires name and phone.");
        err.statusCode = 400;
        err.code = "invalid-argument";
        throw err;
      }
      return {
        name: String(c.name).trim(),
        phone: String(c.phone).trim(),
        channel: ["sms", "voice", "both"].includes(c.channel) ? c.channel : "sms"
      };
    });
    emergencyContacts.set(uid, sanitized);
    return sanitized;
  }

  function getEmergencyContacts(uid) {
    return emergencyContacts.get(uid) || [];
  }

  /**
   * Dispatches high-priority FCM / APNs / VoIP wake-up push to a helper.
   * Privacy invariant: exact GPS coordinates are NEVER included in push payloads.
   */
  function dispatchHelperOfferPush(helperId, requestId, reqDoc) {
    const devices = deviceRegistry.get(helperId) || [];
    const payload = {
      type: "SOS_OFFER",
      requestId,
      distanceKm: reqDoc.distanceKm,
      approxLocation: reqDoc.approxLocation,
      offerExpiresAt: reqDoc.offerExpiresAt
    };

    const entry = {
      id: crypto.randomUUID(),
      kind: "helper_push",
      recipientUid: helperId,
      requestId,
      createdAt: Date.now(),
      targets: devices.map((d) => ({
        platform: d.platform,
        channel: d.voipToken ? "voip_pushkit" : d.platform === "android" ? "fcm_high_priority" : "apns_critical",
        tokenPreview: (d.voipToken || d.pushToken).slice(0, 12) + "..."
      })),
      payload
    };
    dispatchLog.push(entry);
    return entry;
  }

  function dispatchEmergencyContactAlerts(requestId) {
    const reqDoc = requests.get(requestId);
    if (!reqDoc) return [];
    if (reqDoc.status === "cancelled" || reqDoc.status === "completed") {
      return [];
    }

    const contacts = getEmergencyContacts(reqDoc.womanId);
    if (contacts.length === 0) return [];

    const now = Date.now();
    const alerts = [];
    for (const contact of contacts) {
      const token = crypto.randomBytes(18).toString("hex");
      trackingTokens.set(token, {
        requestId,
        womanId: reqDoc.womanId,
        contactName: contact.name,
        phone: contact.phone,
        expiresAt: now + trackingLinkTtlMs,
        revoked: false
      });

      const alert = {
        id: crypto.randomUUID(),
        kind: "emergency_contact_alert",
        requestId,
        womanId: reqDoc.womanId,
        contactName: contact.name,
        phone: contact.phone,
        channel: contact.channel,
        trackingToken: token,
        trackingPath: `/api/track/${token}`,
        message: `URGENT Alehulish SOS: ${contact.name}, check live safety status at /api/track/${token}`,
        createdAt: now
      };
      dispatchLog.push(alert);
      alerts.push(alert);
    }

    reqDoc.emergencyContactsAlertedAt = now;
    reqDoc.updatedAt = now;
    notifyAllWatchersForRequest(requestId);
    return alerts;
  }

  function scheduleOfferRotation(requestId, offerTimeoutMs) {
    const entry = ensureTimerEntry(requestId);
    clearOfferTimerOnly(requestId);

    entry.offerTimer = setTimeout(() => {
      withRequestLock(requestId, async () => {
        const reqDoc = requests.get(requestId);
        if (!reqDoc || reqDoc.status !== "offered") return;

        const mergedTried = Array.from(
          new Set([
            ...(Array.isArray(reqDoc.triedHelperIds) ? reqDoc.triedHelperIds : []),
            ...(Array.isArray(reqDoc.declinedHelperIds) ? reqDoc.declinedHelperIds : []),
            ...(reqDoc.offeredHelperId ? [reqDoc.offeredHelperId] : [])
          ])
        );

        const priv = privateLocations.get(requestId);
        const refLoc =
          priv && typeof priv.lat === "number" && typeof priv.lng === "number"
            ? { lat: priv.lat, lng: priv.lng }
            : reqDoc.approxLocation;

        const nearest = findNearestHelper(refLoc, [...mergedTried, reqDoc.womanId]);
        const offerFields = buildOfferFields(nearest, mergedTried, offerTimeoutMs);
        Object.assign(reqDoc, offerFields, { updatedAt: Date.now() });

        if (offerFields.status === "offered" && offerFields.offeredHelperId) {
          dispatchHelperOfferPush(offerFields.offeredHelperId, requestId, reqDoc);
          scheduleOfferRotation(requestId, offerTimeoutMs);
        } else {
          // No helpers left -> prompt fallback immediately
          reqDoc.fallbackTriggered = true;
          reqDoc.fallbackTriggeredAt = Date.now();
          clearTimerSet(requestId);
        }

        notifyAllWatchersForRequest(requestId);
      }).catch(() => {});
    }, offerTimeoutMs);
  }

  function startServerManagedTimers(
    requestId,
    {
      offerTimeoutMs = defaultOfferTimeoutMs,
      fallbackTimeoutMs = defaultFallbackTimeoutMs,
      contactAlertDelayMs = defaultContactAlertDelayMs
    } = {}
  ) {
    const entry = ensureTimerEntry(requestId);
    const reqDoc = requests.get(requestId);
    if (!reqDoc) return;

    if (reqDoc.status === "offered" && reqDoc.offeredHelperId) {
      dispatchHelperOfferPush(reqDoc.offeredHelperId, requestId, reqDoc);
      scheduleOfferRotation(requestId, offerTimeoutMs);
    }

    if (entry.fallbackTimer) clearTimeout(entry.fallbackTimer);
    entry.fallbackTimer = setTimeout(() => {
      withRequestLock(requestId, async () => {
        const current = requests.get(requestId);
        if (!current) return;
        if (current.status === "offered" || current.status === "searching" || current.status === "declined") {
          current.fallbackTriggered = true;
          current.fallbackTriggeredAt = Date.now();
          current.updatedAt = Date.now();
          notifyAllWatchersForRequest(requestId);
        }
      }).catch(() => {});
    }, fallbackTimeoutMs);

    if (entry.contactTimer) clearTimeout(entry.contactTimer);
    entry.contactTimer = setTimeout(() => {
      withRequestLock(requestId, async () => {
        dispatchEmergencyContactAlerts(requestId);
      }).catch(() => {});
    }, contactAlertDelayMs);
  }

  function notifyLocationWatchers(requestId, locationPayload) {
    const subs = locationWatchers.get(requestId);
    if (!subs || subs.size === 0) return;

    const reqDoc = requests.get(requestId);
    for (const sub of Array.from(subs)) {
      if (sub.res.writableEnded || sub.res.destroyed) {
        subs.delete(sub);
        continue;
      }
      const allowed =
        reqDoc &&
        (reqDoc.womanId === sub.uid ||
          (reqDoc.status === "accepted" && reqDoc.acceptedHelperId === sub.uid));

      if (!allowed || !locationPayload) {
        sub.res.write(
          `event: error\ndata: ${JSON.stringify({
            code: "permission-denied",
            message: "Exact location access revoked or expired."
          })}\n\n`
        );
        sub.res.end();
        subs.delete(sub);
      } else {
        sub.res.write(`event: location\ndata: ${JSON.stringify(locationPayload)}\n\n`);
      }
    }
  }

  function addLocationWatcher(requestId, uid, res) {
    if (!locationWatchers.has(requestId)) {
      locationWatchers.set(requestId, new Set());
    }
    const sub = { uid, res };
    locationWatchers.get(requestId).add(sub);
    return () => {
      const set = locationWatchers.get(requestId);
      if (set) {
        set.delete(sub);
        if (set.size === 0) locationWatchers.delete(requestId);
      }
    };
  }

  function updateLiveLocation(requestId, uid, rawLocation) {
    const reqDoc = requests.get(requestId);
    if (!reqDoc) {
      const err = new Error("Request not found.");
      err.statusCode = 404;
      err.code = "not-found";
      throw err;
    }
    if (reqDoc.womanId !== uid) {
      const err = new Error("Only the woman who created the request can stream location.");
      err.statusCode = 403;
      err.code = "permission-denied";
      throw err;
    }
    if (reqDoc.status === "cancelled" || reqDoc.status === "completed") {
      const err = new Error("Cannot stream location for a cancelled or completed request.");
      err.statusCode = 409;
      err.code = "failed-precondition";
      throw err;
    }

    const exact = validateLocation(rawLocation);
    const approx = toApproxLocation(exact);
    const now = Date.now();

    const locPayload = { lat: exact.lat, lng: exact.lng, updatedAt: now };
    privateLocations.set(requestId, locPayload);
    reqDoc.approxLocation = approx;
    reqDoc.updatedAt = now;

    notifyAllWatchersForRequest(requestId);
    if (reqDoc.status === "accepted") {
      notifyLocationWatchers(requestId, locPayload);
    }

    return locPayload;
  }

  function purgeAndRevokeRequest(requestId) {
    clearTimerSet(requestId);
    privateLocations.delete(requestId);

    for (const record of trackingTokens.values()) {
      if (record.requestId === requestId) {
        record.revoked = true;
      }
    }

    notifyLocationWatchers(requestId, null);
  }

  function resolveTrackingToken(token) {
    const record = trackingTokens.get(token);
    if (!record) {
      const err = new Error("Tracking link not found.");
      err.statusCode = 404;
      err.code = "not-found";
      throw err;
    }
    if (record.revoked || Date.now() > record.expiresAt) {
      const err = new Error("Tracking link has expired or been revoked.");
      err.statusCode = 410;
      err.code = "permission-denied";
      throw err;
    }
    const reqDoc = requests.get(record.requestId);
    if (!reqDoc || reqDoc.status === "cancelled" || reqDoc.status === "completed") {
      const err = new Error("SOS request ended; tracking link revoked.");
      err.statusCode = 410;
      err.code = "permission-denied";
      throw err;
    }

    const exactLoc = privateLocations.get(record.requestId) || null;
    return {
      requestId: record.requestId,
      status: reqDoc.status,
      approxLocation: reqDoc.approxLocation,
      exactLocation: exactLoc ? { lat: exactLoc.lat, lng: exactLoc.lng, updatedAt: exactLoc.updatedAt } : null,
      expiresAt: record.expiresAt
    };
  }

  return {
    withRequestLock,
    registerDevice,
    setEmergencyContacts,
    getEmergencyContacts,
    dispatchHelperOfferPush,
    startServerManagedTimers,
    clearTimerSet,
    clearOfferTimerOnly,
    onRequestAccepted,
    scheduleOfferRotation,
    addLocationWatcher,
    notifyLocationWatchers,
    updateLiveLocation,
    purgeAndRevokeRequest,
    resolveTrackingToken,
    enrollVoicePhrase,
    getVoiceEnrollment,
    getRawVoiceEnrollmentRecord: (uid) => voiceEnrollments.get(uid) || null,
    verifyVoiceSnippet,
    getDispatchLog: () => dispatchLog.map((d) => ({ ...d }))
  };
}
