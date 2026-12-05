import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
      status: "active"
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
      status: "active"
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
      status: "active"
    }
  ]
]);

const usersByUid = new Map(
  Array.from(usersByEmail.values()).map((u) => [u.uid, u])
);

// Session tokens: token -> uid
const sessions = new Map();

// helpers/{uid}
const helpers = new Map([
  [
    "helper-1",
    {
      status: "available",
      location: { lat: 9.03, lng: 38.74 },
      updatedAt: Date.now()
    }
  ],
  [
    "helper-2",
    {
      status: "available",
      location: { lat: 9.1, lng: 38.8 },
      updatedAt: Date.now()
    }
  ]
]);

// requests/{id}
const requests = new Map();

// requests/{id}/private/location
const privateLocations = new Map();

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

function buildOfferFields(nearestHelper, triedHelperIds) {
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
    offerExpiresAt: Date.now() + OFFER_WINDOW_MS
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
  if (!token || !sessions.has(token)) {
    throw makeError(401, "unauthenticated", "Authentication required: sign in first.");
  }
  return { token, uid: sessions.get(token) };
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
    // Health & discovery
    if (req.method === "GET" && pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        mode: "local",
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
      if (!user || user.password !== String(password || "")) {
        throw makeError(401, "auth/invalid-credential", "Invalid email or password.");
      }

      const token = crypto.randomBytes(24).toString("hex");
      sessions.set(token, user.uid);

      sendJson(res, 200, {
        token,
        uid: user.uid,
        role: user.role,
        name: user.name ?? null,
        status: user.status ?? "active"
      });
      return;
    }

    // 2. signOutUser
    if (req.method === "POST" && pathname === "/api/auth/signout") {
      const token = extractToken(req, urlObj);
      if (token) {
        sessions.delete(token);
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // 3. setAvailability
    if (req.method === "POST" && pathname === "/api/helpers/availability") {
      const { uid } = requireAuth(req, urlObj);
      const { status, location } = await readJsonBody(req);

      if (!VALID_HELPER_STATUSES.has(status)) {
        throw makeError(
          400,
          "invalid-argument",
          `Invalid helper status "${status}". Expected: available, busy, or offline.`
        );
      }

      const approx = toApproxLocation(location);
      helpers.set(uid, {
        status,
        location: approx,
        updatedAt: Date.now()
      });

      sendJson(res, 200, { uid, status, location: approx });
      return;
    }

    // 4. createRequest
    if (req.method === "POST" && pathname === "/api/requests") {
      const { uid } = requireAuth(req, urlObj);
      const { location } = await readJsonBody(req);

      const exactLocation = validateLocation(location);
      const approxLocation = toApproxLocation(exactLocation);

      const id = crypto.randomUUID();
      const nearest = findNearestHelper(exactLocation, [uid]);
      const offerFields = buildOfferFields(nearest, []);
      const now = Date.now();

      const requestDoc = {
        womanId: uid,
        acceptedHelperId: null,
        declinedHelperIds: [],
        approxLocation,
        createdAt: now,
        updatedAt: now,
        acceptedAt: null,
        cancelledAt: null,
        ...offerFields
      };

      requests.set(id, requestDoc);
      privateLocations.set(id, {
        lat: exactLocation.lat,
        lng: exactLocation.lng,
        updatedAt: now
      });

      notifyAllWatchersForRequest(id);

      sendJson(res, 201, {
        id,
        status: offerFields.status,
        offeredHelperId: offerFields.offeredHelperId,
        distanceKm: offerFields.distanceKm,
        triedHelperIds: offerFields.triedHelperIds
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
    const reqMatch = pathname.match(/^\/api\/requests\/([^/]+)(?:\/(watch|accept|decline|offer-next|cancel|location))?$/);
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

      // 7. acceptRequest (transactional)
      if (req.method === "POST" && action === "accept") {
        const { uid } = requireAuth(req, urlObj);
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
        data.acceptedAt = now;
        data.updatedAt = now;

        notifyAllWatchersForRequest(requestId);

        sendJson(res, 200, {
          id: requestId,
          status: "accepted",
          acceptedHelperId: uid
        });
        return;
      }

      // 8. declineRequest (transactional)
      if (req.method === "POST" && action === "decline") {
        const { uid } = requireAuth(req, urlObj);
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

        notifyAllWatchersForRequest(requestId);

        sendJson(res, 200, {
          id: requestId,
          status: "declined"
        });
        return;
      }

      // 9. offerNext
      if (req.method === "POST" && action === "offer-next") {
        const { uid } = requireAuth(req, urlObj);
        const { triedIds = [] } = await readJsonBody(req);
        const data = requests.get(requestId);
        if (!data) {
          throw makeError(404, "not-found", "Request not found.");
        }
        if (data.womanId !== uid) {
          throw makeError(403, "permission-denied", "Only the woman who created the request can advance offers.");
        }

        if (data.status === "accepted" || data.status === "cancelled" || data.status === "completed") {
          sendJson(res, 200, {
            id: requestId,
            status: data.status,
            offeredHelperId: data.offeredHelperId ?? null,
            distanceKm: data.distanceKm ?? null,
            triedHelperIds: data.triedHelperIds ?? []
          });
          return;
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

        Object.assign(data, offerFields, { updatedAt: Date.now() });

        notifyAllWatchersForRequest(requestId);

        sendJson(res, 200, {
          id: requestId,
          status: offerFields.status,
          offeredHelperId: offerFields.offeredHelperId,
          distanceKm: offerFields.distanceKm,
          triedHelperIds: offerFields.triedHelperIds
        });
        return;
      }

      // 10. cancelRequest
      if (req.method === "POST" && action === "cancel") {
        const { uid } = requireAuth(req, urlObj);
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

        notifyAllWatchersForRequest(requestId);

        sendJson(res, 200, { id: requestId, status: "cancelled" });
        return;
      }

      // 11. getLocation (exact location privacy enforcement)
      if (req.method === "GET" && action === "location") {
        const { uid } = requireAuth(req, urlObj);
        const data = requests.get(requestId);
        if (!data || !canReadPrivateLocation(data, uid)) {
          throw makeError(
            403,
            "permission-denied",
            "Exact location is restricted to the woman or the currently accepted helper."
          );
        }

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
  server.listen(PORT, HOST, () => {
    console.log("Alehulish local SOS server running (zero npm dependencies):");
    console.log(`  Local:   http://localhost:${PORT}`);
    for (const url of getLanUrls(PORT)) {
      console.log(`  Wi-Fi:   ${url}`);
    }
    console.log("Pre-seeded test accounts (password:", DEFAULT_PASSWORD, "):");
    for (const user of usersByUid.values()) {
      console.log(`  - ${user.role.padEnd(6)} ${user.email} (${user.uid})`);
    }
  });
}

export { server };
