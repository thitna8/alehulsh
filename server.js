import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createProductionSosEngine } from "./sos-engine.js";
import { askSafetyCoach } from "./safety-coach-ai.js";
import { createComplianceAndBillingLedger } from "./compliance-ledger.js";
import { createSupabaseStore } from "./supabase-store.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const OFFER_WINDOW_MS = 10_000;
const VALID_HELPER_STATUSES = new Set(["available", "busy", "offline"]);

const DEFAULT_PASSWORD = process.env.TEST_PASSWORD || "Test1234!";
const WOMAN_EMAIL = (process.env.WOMAN_EMAIL || "woman@alehulish.test").toLowerCase();
const HELPER1_EMAIL = (process.env.HELPER1_EMAIL || "helper1@alehulish.test").toLowerCase();
const HELPER2_EMAIL = (process.env.HELPER2_EMAIL || "helper2@alehulish.test").toLowerCase();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@alehulish.test").toLowerCase();

// ============================================================================
// In-Memory State (mirrors Firestore collections: users, helpers, requests,
// and requests/{id}/private/location)
// ============================================================================

const usersByEmail = new Map([
  [
    WOMAN_EMAIL,
    {
      uid: "woman-1",
      email: WOMAN_EMAIL,
      password: DEFAULT_PASSWORD,
      name: "Test Woman",
      role: "woman",
      status: "active",
      verified: false
    }
  ],
  [
    HELPER1_EMAIL,
    {
      uid: "helper-1",
      email: HELPER1_EMAIL,
      password: DEFAULT_PASSWORD,
      name: "Test Helper 1",
      role: "helper",
      status: "active",
      verified: true
    }
  ],
  [
    HELPER2_EMAIL,
    {
      uid: "helper-2",
      email: HELPER2_EMAIL,
      password: DEFAULT_PASSWORD,
      name: "Test Helper 2",
      role: "helper",
      status: "active",
      verified: true
    }
  ],
  [
    ADMIN_EMAIL,
    {
      uid: "admin-1",
      email: ADMIN_EMAIL,
      password: DEFAULT_PASSWORD,
      name: "Test Admin",
      role: "admin",
      status: "active",
      verified: true
    }
  ]
]);

const usersByUid = new Map(
  Array.from(usersByEmail.values()).map((u) => [u.uid, u])
);

const AUTH_SECRET = process.env.AUTH_SECRET || crypto.randomBytes(32).toString("hex");
const supabaseStore = createSupabaseStore();

// Session tokens: signed HMAC tokens + revocation set for signOut
const sessions = new Map();
const revokedTokens = new Set();

function issueToken(uid) {
  const payload = Buffer.from(
    JSON.stringify({ uid, iat: Date.now(), nonce: crypto.randomBytes(8).toString("hex") }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", AUTH_SECRET).update(payload).digest("base64url");
  const token = `${payload}.${sig}`;
  sessions.set(token, uid);
  return token;
}

function verifyToken(token) {
  if (!token || revokedTokens.has(token)) return null;
  if (sessions.has(token)) return sessions.get(token);

  const dotIdx = token.indexOf(".");
  if (dotIdx === -1) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto.createHmac("sha256", AUTH_SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed?.uid && usersByUid.has(parsed.uid)) {
      sessions.set(token, parsed.uid);
      return parsed.uid;
    }
  } catch {
    return null;
  }
  return null;
}

// helpers/{uid}
const helpers = new Map([
  [
    "helper-1",
    {
      status: "available",
      location: { lat: 9.03, lng: 38.74 },
      approved: true,
      suspended: false,
      updatedAt: Date.now()
    }
  ],
  [
    "helper-2",
    {
      status: "available",
      location: { lat: 9.1, lng: 38.8 },
      approved: true,
      suspended: false,
      updatedAt: Date.now()
    }
  ]
]);

// requests/{id}
const requests = new Map();

// requests/{id}/private/location
const privateLocations = new Map();

// reports/{id} and non-PII accessLogs
const reports = new Map();
const accessLogs = [];

function recordAccessLog(event, actorUid, targetId, outcome = "ok") {
  const log = {
    id: `log-${Date.now()}-${accessLogs.length + 1}`,
    event,
    actorUid,
    targetId,
    outcome,
    at: Date.now()
  };
  accessLogs.unshift(log);
  if (accessLogs.length > 100) {
    accessLogs.length = 100;
  }
  void supabaseStore.insertAccessLog(log).catch(() => {});
}

// Active SSE watchers
// requestWatchers: Map<requestId, Set<{ uid: string, res: http.ServerResponse }>>
const requestWatchers = new Map();
// offerWatchers: Set<{ uid: string, res: http.ServerResponse, lastPayload: string }>
const offerWatchers = new Set();

// ============================================================================
// Domain & Validation Helpers (mirrors backend.js + firestore.rules)
// ============================================================================

function makeError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function validateLocation(location) {
  if (!location || typeof location !== "object") {
    throw makeError(400, "invalid-argument", "Location must be an object with { lat, lng }.");
  }
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw makeError(400, "invalid-argument", "Invalid latitude: must be a number between -90 and 90.");
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw makeError(400, "invalid-argument", "Invalid longitude: must be a number between -180 and 180.");
  }
  return { lat, lng };
}

function toApproxLocation(location) {
  const { lat, lng } = validateLocation(location);
  return {
    lat: Math.round(lat * 100) / 100,
    lng: Math.round(lng * 100) / 100
  };
}

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function calculateDistanceKm(a, b) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * sinLng * sinLng;
  const km = 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(km * 100) / 100;
}

function findNearestHelper(referenceLocation, excludeIds = []) {
  const excluded = new Set(excludeIds.filter(Boolean));
  let best = null;

  for (const [helperId, data] of helpers.entries()) {
    if (excluded.has(helperId)) continue;
    if (data.status !== "available") continue;
    if (data.suspended === true || data.approved === false) continue;
    if (!data?.location || typeof data.location.lat !== "number" || typeof data.location.lng !== "number") {
      continue;
    }
    const dist = calculateDistanceKm(referenceLocation, data.location);
    if (!best || dist < best.distanceKm) {
      best = { helperId, distanceKm: dist };
    }
  }

  return best;
}

function buildOfferFields(nearestHelper, triedHelperIds, offerTimeoutMs = OFFER_WINDOW_MS) {
  if (!nearestHelper) {
    return {
      status: "none",
      offeredHelperId: null,
      distanceKm: null,
      triedHelperIds,
      offerExpiresAt: null
    };
  }
  return {
    status: "offered",
    offeredHelperId: nearestHelper.helperId,
    distanceKm: nearestHelper.distanceKm,
    triedHelperIds: [...triedHelperIds, nearestHelper.helperId],
    offerExpiresAt: Date.now() + offerTimeoutMs
  };
}

function canReadRequest(reqDoc, uid) {
  return (
    reqDoc.womanId === uid ||
    reqDoc.offeredHelperId === uid ||
    reqDoc.acceptedHelperId === uid
  );
}

function canReadPrivateLocation(reqDoc, uid) {
  return (
    reqDoc.womanId === uid ||
    (reqDoc.status === "accepted" && reqDoc.acceptedHelperId === uid)
  );
}

function getActiveOffersForHelper(uid) {
  const offers = [];
  for (const [id, data] of requests.entries()) {
    if (data.status === "offered" && data.offeredHelperId === uid) {
      offers.push({ id, ...data });
    }
  }
  return offers;
}

// ============================================================================
// Real-Time Notification Helpers (SSE)
// ============================================================================

function sendSseEvent(res, eventName, payload) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function notifyRequestWatchers(requestId) {
  const subs = requestWatchers.get(requestId);
  if (!subs || subs.size === 0) return;

  const reqDoc = requests.get(requestId);
  for (const sub of subs) {
    if (!reqDoc) {
      sendSseEvent(sub.res, "snapshot", null);
    } else if (!canReadRequest(reqDoc, sub.uid)) {
      sendSseEvent(sub.res, "error", {
        code: "permission-denied",
        message: "Missing or insufficient permissions to read this request."
      });
    } else {
      sendSseEvent(sub.res, "snapshot", { id: requestId, ...reqDoc });
    }
  }
}

function notifyOfferWatchers() {
  for (const sub of offerWatchers) {
    const offers = getActiveOffersForHelper(sub.uid);
    const serialized = JSON.stringify(offers);
    if (serialized !== sub.lastPayload) {
      sub.lastPayload = serialized;
      sendSseEvent(sub.res, "offers", offers);
    }
  }
}

function notifyAllWatchersForRequest(requestId) {
  notifyRequestWatchers(requestId);
  notifyOfferWatchers();
}

const engine = createProductionSosEngine({
  helpers,
  requests,
  privateLocations,
  findNearestHelper,
  buildOfferFields,
  validateLocation,
  toApproxLocation,
  notifyAllWatchersForRequest
});

const compliance = createComplianceAndBillingLedger({
  usersByUid,
  helpers,
  requests,
  recordAccessLog
});

// ============================================================================
// HTTP Helpers
// ============================================================================

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function sendJson(res, statusCode, payload) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendError(res, err) {
  const statusCode = err.statusCode || 500;
  sendJson(res, statusCode, {
    error: err.message || "Internal server error",
    code: err.code || "internal"
  });
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 1024 * 1024) {
      throw makeError(413, "payload-too-large", "Request body too large.");
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw makeError(400, "invalid-argument", "Invalid JSON request body.");
  }
}

function extractToken(req, urlObj) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const queryToken = urlObj.searchParams.get("token");
  return queryToken ? queryToken.trim() : "";
}

function requireAuth(req, urlObj) {
  const token = extractToken(req, urlObj);
  const uid = verifyToken(token);
  if (!uid) {
    throw makeError(401, "unauthenticated", "Authentication required: sign in first.");
  }
  return { token, uid };
}

function requireAdmin(req, urlObj) {
  const auth = requireAuth(req, urlObj);
  const user = usersByUid.get(auth.uid);
  if (!user || user.role !== "admin") {
    throw makeError(403, "permission-denied", "Administrator role required.");
  }
  return auth;
}

function ensureHelperNotSuspended(uid) {
  const existing = helpers.get(uid);
  if (existing && (existing.suspended === true || existing.approved === false)) {
    throw makeError(403, "permission-denied", "Helper account is suspended or pending approval.");
  }
}

function tryServeStatic(req, res, pathname) {
  // Serve backend.local.js directly for browser ES module imports
  if (pathname === "/backend.local.js") {
    const filePath = path.join(__dirname, "backend.local.js");
    if (fs.existsSync(filePath)) {
      setCorsHeaders(res);
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      fs.createReadStream(filePath).pipe(res);
      return true;
    }
  }

  // Optionally serve static PWA files from ./public if present
  const publicDir = path.join(__dirname, "public");
  if (!fs.existsSync(publicDir)) {
    return false;
  }

  const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const resolved = path.resolve(publicDir, relPath);
  if (!resolved.startsWith(publicDir + path.sep) && resolved !== publicDir) {
    return false;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return false;
  }

  const ext = path.extname(resolved).toLowerCase();
  const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".webmanifest": "application/manifest+json; charset=utf-8"
  };

  setCorsHeaders(res);
  res.writeHead(200, {
    "Content-Type": mimeTypes[ext] || "application/octet-stream",
    "Cache-Control": "no-cache"
  });
  fs.createReadStream(resolved).pipe(res);
  return true;
}

// ============================================================================
// HTTP Request Router
// ============================================================================

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname;

  try {
    // Health & discovery (used by Render healthCheckPath)
    if (req.method === "GET" && pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        mode: supabaseStore.enabled ? "supabase" : "memory",
        storage: supabaseStore.enabled ? "supabase" : "in-memory",
        helpersCount: helpers.size,
        requestsCount: requests.size
      });
      return;
    }

    // 1. signIn
    if (req.method === "POST" && pathname === "/api/auth/signin") {
      const { email, password } = await readJsonBody(req);
      const normalizedEmail = String(email || "").trim().toLowerCase();
      const user = usersByEmail.get(normalizedEmail);
      const pwValid =
        user &&
        (user.passwordHash
          ? user.passwordHash === supabaseStore.hashPassword(password)
          : user.password === String(password || ""));

      if (!pwValid) {
        throw makeError(401, "auth/invalid-credential", "Invalid email or password.");
      }

      const token = issueToken(user.uid);

      sendJson(res, 200, {
        token,
        uid: user.uid,
        role: user.role,
        name: user.name ?? null,
        status: user.status ?? "active",
        verified: Boolean(user.verified)
      });
      return;
    }

    // 2. signOutUser
    if (req.method === "POST" && pathname === "/api/auth/signout") {
      const token = extractToken(req, urlObj);
      if (token) {
        sessions.delete(token);
        revokedTokens.add(token);
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // 3. setAvailability
    if (req.method === "POST" && pathname === "/api/helpers/availability") {
      const { uid } = requireAuth(req, urlObj);
      ensureHelperNotSuspended(uid);
      const { status, location } = await readJsonBody(req);

      if (!VALID_HELPER_STATUSES.has(status)) {
        throw makeError(
          400,
          "invalid-argument",
          `Invalid helper status "${status}". Expected: available, busy, or offline.`
        );
      }

      const prev = helpers.get(uid);
      const approx = toApproxLocation(location);
      const helperRecord = {
        status,
        location: approx,
        approved: prev ? prev.approved !== false : true,
        suspended: prev ? prev.suspended === true : false,
        faydaVerifiedAt: prev?.faydaVerifiedAt ?? null,
        updatedAt: Date.now()
      };
      helpers.set(uid, helperRecord);
      await supabaseStore.upsertHelper(uid, helperRecord).catch(() => {});

      sendJson(res, 200, { uid, status, location: approx });
      return;
    }

    // 4. createRequest
    if (req.method === "POST" && pathname === "/api/requests") {
      const { uid } = requireAuth(req, urlObj);
      const {
        location,
        serverManaged = false,
        offerTimeoutMs,
        fallbackTimeoutMs,
        contactAlertDelayMs
      } = await readJsonBody(req);
      const user = usersByUid.get(uid);

      const exactLocation = validateLocation(location);
      const approxLocation = toApproxLocation(exactLocation);

      const id = crypto.randomUUID();
      const nearest = findNearestHelper(exactLocation, [uid]);
      const effectiveOfferMs = Number.isFinite(Number(offerTimeoutMs))
        ? Math.max(20, Number(offerTimeoutMs))
        : OFFER_WINDOW_MS;
      const offerFields = buildOfferFields(nearest, [], effectiveOfferMs);
      const now = Date.now();

      const requestDoc = {
        womanId: uid,
        womanVerified: Boolean(user?.verified),
        serverManaged: Boolean(serverManaged),
        acceptedHelperId: null,
        declinedHelperIds: [],
        involvedHelperIds: nearest ? [nearest.helperId] : [],
        approxLocation,
        createdAt: now,
        updatedAt: now,
        acceptedAt: null,
        cancelledAt: null,
        completedAt: null,
        fallbackTriggered: false,
        fallbackTriggeredAt: null,
        emergencyContactsAlertedAt: null,
        ...offerFields
      };

      requests.set(id, requestDoc);
      const privLoc = {
        lat: exactLocation.lat,
        lng: exactLocation.lng,
        updatedAt: now
      };
      privateLocations.set(id, privLoc);
      await supabaseStore.upsertRequest(id, requestDoc).catch(() => {});
      await supabaseStore.upsertPrivateLocation(id, privLoc).catch(() => {});

      if (serverManaged) {
        engine.startServerManagedTimers(id, {
          offerTimeoutMs: effectiveOfferMs,
          fallbackTimeoutMs: Number.isFinite(Number(fallbackTimeoutMs))
            ? Math.max(20, Number(fallbackTimeoutMs))
            : undefined,
          contactAlertDelayMs: Number.isFinite(Number(contactAlertDelayMs))
            ? Math.max(10, Number(contactAlertDelayMs))
            : undefined
        });
      } else if (offerFields.status === "offered" && offerFields.offeredHelperId) {
        engine.dispatchHelperOfferPush(offerFields.offeredHelperId, id, requestDoc);
      }

      notifyAllWatchersForRequest(id);

      sendJson(res, 201, {
        id,
        status: offerFields.status,
        offeredHelperId: offerFields.offeredHelperId,
        distanceKm: offerFields.distanceKm,
        triedHelperIds: offerFields.triedHelperIds,
        womanVerified: requestDoc.womanVerified,
        serverManaged: requestDoc.serverManaged
      });
      return;
    }

    // 5. watchOffers (SSE)
    if (req.method === "GET" && pathname === "/api/offers/watch") {
      const { uid } = requireAuth(req, urlObj);
      setCorsHeaders(res);
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive"
      });
      res.flushHeaders?.();

      const initialOffers = getActiveOffersForHelper(uid);
      const sub = { uid, res, lastPayload: JSON.stringify(initialOffers) };
      offerWatchers.add(sub);
      sendSseEvent(res, "offers", initialOffers);

      const heartbeat = setInterval(() => {
        if (!res.writableEnded) res.write(": ping\n\n");
      }, 15_000);

      req.on("close", () => {
        clearInterval(heartbeat);
        offerWatchers.delete(sub);
      });
      return;
    }

    // Request-scoped routes: /api/requests/:id/...
    const reqMatch = pathname.match(
      /^\/api\/requests\/([^/]+)(?:\/(watch|accept|decline|offer-next|cancel|complete|location|location\/watch))?$/
    );
    if (reqMatch) {
      const requestId = decodeURIComponent(reqMatch[1]);
      const action = reqMatch[2] || null;

      // 6. watchRequest (SSE)
      if (req.method === "GET" && action === "watch") {
        const { uid } = requireAuth(req, urlObj);
        setCorsHeaders(res);
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive"
        });
        res.flushHeaders?.();

        const sub = { uid, res };
        if (!requestWatchers.has(requestId)) {
          requestWatchers.set(requestId, new Set());
        }
        requestWatchers.get(requestId).add(sub);

        const reqDoc = requests.get(requestId);
        if (!reqDoc) {
          sendSseEvent(res, "snapshot", null);
        } else if (!canReadRequest(reqDoc, uid)) {
          sendSseEvent(res, "error", {
            code: "permission-denied",
            message: "Missing or insufficient permissions to read this request."
          });
        } else {
          sendSseEvent(res, "snapshot", { id: requestId, ...reqDoc });
        }

        const heartbeat = setInterval(() => {
          if (!res.writableEnded) res.write(": ping\n\n");
        }, 15_000);

        req.on("close", () => {
          clearInterval(heartbeat);
          const set = requestWatchers.get(requestId);
          if (set) {
            set.delete(sub);
            if (set.size === 0) requestWatchers.delete(requestId);
          }
        });
        return;
      }

      // 7. acceptRequest (transactional + per-request lock)
      if (req.method === "POST" && action === "accept") {
        const { uid } = requireAuth(req, urlObj);
        ensureHelperNotSuspended(uid);
        const result = await engine.withRequestLock(requestId, async () => {
          const data = requests.get(requestId);
          if (!data) {
            throw makeError(404, "not-found", "Request not found.");
          }
          if (data.status !== "offered" || data.offeredHelperId !== uid) {
            throw makeError(409, "failed-precondition", "Offer is no longer active or was not offered to you.");
          }

          const now = Date.now();
          data.status = "accepted";
          data.acceptedHelperId = uid;
          data.involvedHelperIds = Array.from(new Set([...(data.involvedHelperIds || []), uid]));
          data.acceptedAt = now;
          data.updatedAt = now;

          engine.onRequestAccepted(requestId);
          notifyAllWatchersForRequest(requestId);
          await supabaseStore.upsertRequest(requestId, data).catch(() => {});

          return {
            id: requestId,
            status: "accepted",
            acceptedHelperId: uid
          };
        });
        sendJson(res, 200, result);
        return;
      }

      // 8. declineRequest (transactional + per-request lock)
      if (req.method === "POST" && action === "decline") {
        const { uid } = requireAuth(req, urlObj);
        const result = await engine.withRequestLock(requestId, async () => {
          const data = requests.get(requestId);
          if (!data) {
            throw makeError(404, "not-found", "Request not found.");
          }
          if (data.status !== "offered" || data.offeredHelperId !== uid) {
            throw makeError(409, "failed-precondition", "Offer is no longer active or was not offered to you.");
          }

          const declinedSet = new Set(Array.isArray(data.declinedHelperIds) ? data.declinedHelperIds : []);
          declinedSet.add(uid);

          data.status = "declined";
          data.offeredHelperId = null;
          data.acceptedHelperId = null;
          data.declinedHelperIds = Array.from(declinedSet);
          data.updatedAt = Date.now();

          engine.clearOfferTimerOnly(requestId);
          notifyAllWatchersForRequest(requestId);
          await supabaseStore.upsertRequest(requestId, data).catch(() => {});

          if (data.serverManaged) {
            engine.scheduleOfferRotation(requestId, 0);
          }

          return {
            id: requestId,
            status: "declined"
          };
        });
        sendJson(res, 200, result);
        return;
      }

      // 9. offerNext (per-request lock)
      if (req.method === "POST" && action === "offer-next") {
        const { uid } = requireAuth(req, urlObj);
        const { triedIds = [] } = await readJsonBody(req);
        const result = await engine.withRequestLock(requestId, async () => {
          const data = requests.get(requestId);
          if (!data) {
            throw makeError(404, "not-found", "Request not found.");
          }
          if (data.womanId !== uid) {
            throw makeError(403, "permission-denied", "Only the woman who created the request can advance offers.");
          }

          if (data.status === "accepted" || data.status === "cancelled" || data.status === "completed") {
            return {
              id: requestId,
              status: data.status,
              offeredHelperId: data.offeredHelperId ?? null,
              distanceKm: data.distanceKm ?? null,
              triedHelperIds: data.triedHelperIds ?? []
            };
          }

          const mergedTried = Array.from(
            new Set([
              ...(Array.isArray(data.triedHelperIds) ? data.triedHelperIds : []),
              ...(Array.isArray(data.declinedHelperIds) ? data.declinedHelperIds : []),
              ...(Array.isArray(triedIds) ? triedIds : [])
            ])
          );

          let referenceLocation = data.approxLocation;
          const priv = privateLocations.get(requestId);
          if (priv && typeof priv.lat === "number" && typeof priv.lng === "number") {
            referenceLocation = { lat: priv.lat, lng: priv.lng };
          }

          const nearest = findNearestHelper(referenceLocation, [...mergedTried, uid]);
          const offerFields = buildOfferFields(nearest, mergedTried);
          const nextInvolved = nearest
            ? Array.from(new Set([...(data.involvedHelperIds || []), nearest.helperId]))
            : data.involvedHelperIds || [];

          Object.assign(data, offerFields, {
            involvedHelperIds: nextInvolved,
            updatedAt: Date.now()
          });

          if (offerFields.status === "offered" && offerFields.offeredHelperId) {
            engine.dispatchHelperOfferPush(offerFields.offeredHelperId, requestId, data);
          }

          notifyAllWatchersForRequest(requestId);
          await supabaseStore.upsertRequest(requestId, data).catch(() => {});

          return {
            id: requestId,
            status: offerFields.status,
            offeredHelperId: offerFields.offeredHelperId,
            distanceKm: offerFields.distanceKm,
            triedHelperIds: offerFields.triedHelperIds
          };
        });
        sendJson(res, 200, result);
        return;
      }

      // 10. cancelRequest (per-request lock + purge exact location + revoke tracking links)
      if (req.method === "POST" && action === "cancel") {
        const { uid } = requireAuth(req, urlObj);
        const result = await engine.withRequestLock(requestId, async () => {
          const data = requests.get(requestId);
          if (!data) {
            throw makeError(404, "not-found", "Request not found.");
          }
          if (data.womanId !== uid) {
            throw makeError(403, "permission-denied", "Only the woman who created the request can cancel it.");
          }

          const now = Date.now();
          data.status = "cancelled";
          data.offeredHelperId = null;
          data.acceptedHelperId = null;
          data.offerExpiresAt = null;
          data.cancelledAt = now;
          data.updatedAt = now;

          engine.purgeAndRevokeRequest(requestId);
          notifyAllWatchersForRequest(requestId);
          await supabaseStore.upsertRequest(requestId, data).catch(() => {});
          await supabaseStore.deletePrivateLocation(requestId).catch(() => {});

          return { id: requestId, status: "cancelled" };
        });
        sendJson(res, 200, result);
        return;
      }

      // 10b. completeRequest (per-request lock + purge exact location + revoke tracking links)
      if (req.method === "POST" && action === "complete") {
        const { uid } = requireAuth(req, urlObj);
        const result = await engine.withRequestLock(requestId, async () => {
          const data = requests.get(requestId);
          if (!data) {
            throw makeError(404, "not-found", "Request not found.");
          }
          if (data.womanId !== uid) {
            throw makeError(403, "permission-denied", "Only the woman who created the request can complete it.");
          }

          const now = Date.now();
          data.status = "completed";
          data.offeredHelperId = null;
          data.offerExpiresAt = null;
          data.completedAt = now;
          data.updatedAt = now;

          engine.purgeAndRevokeRequest(requestId);
          notifyAllWatchersForRequest(requestId);
          await supabaseStore.upsertRequest(requestId, data).catch(() => {});
          await supabaseStore.deletePrivateLocation(requestId).catch(() => {});

          return { id: requestId, status: "completed" };
        });
        sendJson(res, 200, result);
        return;
      }

      // 11. getLocation (exact location privacy enforcement)
      if (req.method === "GET" && action === "location") {
        const { uid } = requireAuth(req, urlObj);
        const data = requests.get(requestId);
        if (!data || !canReadPrivateLocation(data, uid)) {
          recordAccessLog("location_read", uid, requestId, "denied");
          throw makeError(
            403,
            "permission-denied",
            "Exact location is restricted to the woman or the currently accepted helper."
          );
        }

        recordAccessLog("location_read", uid, requestId, "allowed");
        const loc = privateLocations.get(requestId);
        if (!loc) {
          sendJson(res, 200, { location: null });
          return;
        }

        sendJson(res, 200, {
          location: {
            lat: loc.lat,
            lng: loc.lng,
            updatedAt: loc.updatedAt ?? null
          }
        });
        return;
      }

      // 11b. updateLocation (woman streams live GPS updates)
      if (req.method === "POST" && action === "location") {
        const { uid } = requireAuth(req, urlObj);
        const { location } = await readJsonBody(req);
        const updated = await engine.withRequestLock(requestId, async () =>
          engine.updateLiveLocation(requestId, uid, location)
        );
        await supabaseStore.upsertRequest(requestId, requests.get(requestId)).catch(() => {});
        await supabaseStore.upsertPrivateLocation(requestId, updated).catch(() => {});
        sendJson(res, 200, { location: updated });
        return;
      }

      // 11c. watchLocation (SSE live exact GPS stream while status == "accepted")
      if (req.method === "GET" && action === "location/watch") {
        const { uid } = requireAuth(req, urlObj);
        const data = requests.get(requestId);
        if (!data || !canReadPrivateLocation(data, uid)) {
          recordAccessLog("location_watch", uid, requestId, "denied");
          throw makeError(
            403,
            "permission-denied",
            "Exact location stream is restricted to the woman or currently accepted helper."
          );
        }

        setCorsHeaders(res);
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive"
        });
        res.flushHeaders?.();

        const removeWatcher = engine.addLocationWatcher(requestId, uid, res);
        const loc = privateLocations.get(requestId);
        if (loc) {
          sendSseEvent(res, "location", {
            lat: loc.lat,
            lng: loc.lng,
            updatedAt: loc.updatedAt ?? null
          });
        }

        const heartbeat = setInterval(() => {
          if (!res.writableEnded) res.write(": ping\n\n");
        }, 15_000);

        req.on("close", () => {
          clearInterval(heartbeat);
          removeWatcher();
        });
        return;
      }
    }

    // 12. Report a helper (Woman submits complaint for a request she created)
    if (req.method === "POST" && pathname === "/api/reports") {
      const { uid } = requireAuth(req, urlObj);
      const { requestId, helperId, reason } = await readJsonBody(req);
      const reqDoc = requests.get(String(requestId || ""));
      if (!reqDoc) {
        throw makeError(404, "not-found", "Request not found.");
      }
      if (reqDoc.womanId !== uid) {
        throw makeError(403, "permission-denied", "Only the woman who created the request can report a helper.");
      }
      const cleanHelperId = String(helperId || "").trim();
      const involved = new Set([
        ...(Array.isArray(reqDoc.involvedHelperIds) ? reqDoc.involvedHelperIds : []),
        reqDoc.offeredHelperId,
        reqDoc.acceptedHelperId
      ].filter(Boolean));
      if (!cleanHelperId || !involved.has(cleanHelperId)) {
        throw makeError(400, "invalid-argument", "Helper was not involved in this request.");
      }
      const cleanReason = String(reason || "").trim();
      if (!cleanReason) {
        throw makeError(400, "invalid-argument", "Please provide a reason for the report.");
      }

      const id = crypto.randomUUID();
      const report = {
        id,
        requestId: String(requestId),
        reporterId: uid,
        helperId: cleanHelperId,
        reason: cleanReason.slice(0, 300),
        status: "open",
        resolution: null,
        createdAt: Date.now()
      };
      reports.set(id, report);
      recordAccessLog("report_filed", uid, cleanHelperId, "ok");
      await supabaseStore.upsertReport(report).catch(() => {});

      sendJson(res, 201, report);
      return;
    }

    // 13. Admin: list reports and non-PII access logs (no survivor exact locations)
    if (req.method === "GET" && pathname === "/api/admin/reports") {
      const { uid } = requireAdmin(req, urlObj);
      recordAccessLog("admin_reports_viewed", uid, "reports", "ok");
      sendJson(res, 200, {
        reports: Array.from(reports.values()).sort((a, b) => b.createdAt - a.createdAt),
        accessLogs: accessLogs.slice(0, 30)
      });
      return;
    }

    // 14. Admin: list helpers and trust/approval status
    if (req.method === "GET" && pathname === "/api/admin/helpers") {
      requireAdmin(req, urlObj);
      const list = Array.from(helpers.entries()).map(([helperId, data]) => {
        const user = usersByUid.get(helperId);
        return {
          uid: helperId,
          name: user?.name ?? helperId,
          verified: Boolean(user?.verified),
          faydaVerifiedAt: data.faydaVerifiedAt ?? null,
          pendingApproval: data.approved !== true && data.suspended !== true,
          status: data.status,
          approved: data.approved !== false,
          suspended: data.suspended === true,
          location: data.location ?? null,
          updatedAt: data.updatedAt ?? null
        };
      });
      sendJson(res, 200, { helpers: list });
      return;
    }

    // 15. Admin: approve or suspend a helper
    const adminHelperMatch = pathname.match(/^\/api\/admin\/helpers\/([^/]+)\/trust$/);
    if (req.method === "POST" && adminHelperMatch) {
      const { uid } = requireAdmin(req, urlObj);
      const targetUid = decodeURIComponent(adminHelperMatch[1]);
      const data = helpers.get(targetUid);
      if (!data) {
        throw makeError(404, "not-found", "Helper not found.");
      }
      const { approved, suspended } = await readJsonBody(req);
      if (typeof approved === "boolean") data.approved = approved;
      if (typeof suspended === "boolean") {
        data.suspended = suspended;
        if (suspended) {
          data.status = "offline";
        }
      }
      data.updatedAt = Date.now();
      recordAccessLog("helper_trust_updated", uid, targetUid, data.suspended ? "suspended" : "active");
      await supabaseStore.upsertHelper(targetUid, data).catch(() => {});

      sendJson(res, 200, {
        uid: targetUid,
        status: data.status,
        approved: data.approved,
        suspended: data.suspended
      });
      return;
    }

    // 16. Admin: resolve a report (suspend_helper or dismiss)
    const adminReportMatch = pathname.match(/^\/api\/admin\/reports\/([^/]+)\/resolve$/);
    if (req.method === "POST" && adminReportMatch) {
      const { uid } = requireAdmin(req, urlObj);
      const reportId = decodeURIComponent(adminReportMatch[1]);
      const report = reports.get(reportId);
      if (!report) {
        throw makeError(404, "not-found", "Report not found.");
      }
      const { action } = await readJsonBody(req);
      if (action !== "suspend_helper" && action !== "dismiss") {
        throw makeError(400, "invalid-argument", "Action must be 'suspend_helper' or 'dismiss'.");
      }

      report.status = "resolved";
      report.resolution = action;
      report.resolvedAt = Date.now();
      report.resolvedBy = uid;

      if (action === "suspend_helper") {
        const helperData = helpers.get(report.helperId);
        if (helperData) {
          helperData.suspended = true;
          helperData.status = "offline";
          helperData.updatedAt = Date.now();
          await supabaseStore.upsertHelper(report.helperId, helperData).catch(() => {});
        }
      }
      recordAccessLog("report_resolved", uid, report.helperId, action);
      await supabaseStore.upsertReport(report).catch(() => {});

      sendJson(res, 200, report);
      return;
    }

    // 17. Production Push/VoIP device registration
    if (req.method === "POST" && pathname === "/api/devices/register") {
      const { uid } = requireAuth(req, urlObj);
      const body = await readJsonBody(req);
      const registered = engine.registerDevice(uid, body);
      sendJson(res, 200, registered);
      return;
    }

    // 18. Pre-approved Emergency Contacts (for SMS / Voice auto-alert)
    if (req.method === "POST" && pathname === "/api/contacts") {
      const { uid } = requireAuth(req, urlObj);
      const { contacts } = await readJsonBody(req);
      const saved = engine.setEmergencyContacts(uid, contacts);
      sendJson(res, 200, { contacts: saved });
      return;
    }

    if (req.method === "GET" && pathname === "/api/contacts") {
      const { uid } = requireAuth(req, urlObj);
      sendJson(res, 200, { contacts: engine.getEmergencyContacts(uid) });
      return;
    }

    // 19. Temporary emergency-contact tracking link resolution
    const trackMatch = pathname.match(/^\/api\/track\/([^/]+)$/);
    if (req.method === "GET" && trackMatch) {
      const token = decodeURIComponent(trackMatch[1]);
      const tracking = engine.resolveTrackingToken(token);
      sendJson(res, 200, tracking);
      return;
    }

    // 20. Scoped dispatch log for current user's push/SMS alerts
    if (req.method === "GET" && pathname === "/api/dispatches") {
      const { uid } = requireAuth(req, urlObj);
      const items = engine
        .getDispatchLog()
        .filter((d) => d.recipientUid === uid || d.womanId === uid);
      sendJson(res, 200, { dispatches: items });
      return;
    }

    // 21. Encrypted Voice Phrase Enrollment (never stores raw continuous audio)
    if (req.method === "POST" && pathname === "/api/voice/phrase") {
      const { uid } = requireAuth(req, urlObj);
      const body = await readJsonBody(req);
      const enrolled = engine.enrollVoicePhrase(uid, body);
      sendJson(res, 200, enrolled);
      return;
    }

    if (req.method === "GET" && pathname === "/api/voice/phrase") {
      const { uid } = requireAuth(req, urlObj);
      sendJson(res, 200, engine.getVoiceEnrollment(uid));
      return;
    }

    // 22. Optional Opt-In Backend AI Verification & Acoustic Distress Check
    if (req.method === "POST" && pathname === "/api/voice/verify") {
      const { uid } = requireAuth(req, urlObj);
      const body = await readJsonBody(req);
      const verified = await engine.verifyVoiceSnippet(uid, body);
      sendJson(res, 200, verified);
      return;
    }

    // 23. Ephemeral Safety Coach AI (RAG over vetted content, zero server chat storage)
    if (req.method === "POST" && pathname === "/api/coach/ask") {
      const { question } = await readJsonBody(req);
      const reply = await askSafetyCoach({ question });
      sendJson(res, 200, reply);
      return;
    }

    // 24. Fayda National ID Verification (explicit consent required; helpers still need admin approval)
    if (req.method === "POST" && pathname === "/api/fayda/verify") {
      const { uid } = requireAuth(req, urlObj);
      const body = await readJsonBody(req);
      const result = compliance.verifyWithFayda(uid, body);
      const user = usersByUid.get(uid);
      if (user) await supabaseStore.upsertUser(user).catch(() => {});
      if (user?.role === "helper" && helpers.has(uid)) {
        await supabaseStore.upsertHelper(uid, helpers.get(uid)).catch(() => {});
      }
      sendJson(res, 200, result);
      return;
    }

    // 25. Proclamation 1321/2024 Compliance Summary
    if (req.method === "GET" && pathname === "/api/compliance") {
      sendJson(res, 200, compliance.getComplianceStatus());
      return;
    }

    // Static assets (backend.local.js or ./public/*)
    if (req.method === "GET" && tryServeStatic(req, res, pathname)) {
      return;
    }

    // Default friendly landing response when no ./public/index.html exists
    if (req.method === "GET" && pathname === "/") {
      sendJson(res, 200, {
        name: "Alehulish Local SOS Server",
        status: "running",
        endpoints: [
          "POST /api/auth/signin",
          "POST /api/auth/signout",
          "POST /api/helpers/availability",
          "POST /api/requests",
          "GET  /api/requests/:id/watch",
          "GET  /api/offers/watch",
          "POST /api/requests/:id/accept",
          "POST /api/requests/:id/decline",
          "POST /api/requests/:id/offer-next",
          "POST /api/requests/:id/cancel",
          "GET  /api/requests/:id/location"
        ],
        testUsers: Array.from(usersByUid.values()).map((u) => ({
          uid: u.uid,
          email: u.email,
          role: u.role
        }))
      });
      return;
    }

    throw makeError(404, "not-found", `Route not found: ${req.method} ${pathname}`);
  } catch (err) {
    sendError(res, err);
  }
});

function getLanUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal) {
        urls.push(`http://${entry.address}:${port}`);
      }
    }
  }
  return urls;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  supabaseStore
    .hydrateOrSeed({
      usersByEmail,
      usersByUid,
      helpers,
      requests,
      privateLocations,
      reports,
      accessLogs
    })
    .then((res) => {
      if (res?.hydrated) {
        console.log(`Supabase database connected (${res.seeded ? "seeded initial test accounts" : "hydrated existing state"}).`);
      }
    })
    .catch((err) => {
      console.error("Supabase startup hydration warning:", err.message);
    })
    .finally(() => {
      server.listen(PORT, HOST, () => {
        console.log(`Alehulish backend running (storage: ${supabaseStore.enabled ? "supabase" : "in-memory"}):`);
        console.log(`  Local:   http://localhost:${PORT}`);
        for (const url of getLanUrls(PORT)) {
          console.log(`  Wi-Fi:   ${url}`);
        }
        console.log("Pre-seeded test accounts (password:", DEFAULT_PASSWORD, "):");
        for (const user of usersByUid.values()) {
          console.log(`  - ${user.role.padEnd(6)} ${user.email} (${user.uid})`);
        }
      });
    });
}

export { server, engine, compliance, supabaseStore };
