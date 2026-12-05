const VALID_HELPER_STATUSES = new Set(["available", "busy", "offline"]);

let customServerUrl = null;
let currentSession = null; // { token, uid, role, name, status }
const activeWatchers = new Set();

export function setServerUrl(url) {
  customServerUrl = url ? String(url).replace(/\/+$/, "") : null;
}

export function getServerUrl() {
  if (customServerUrl) {
    return customServerUrl;
  }
  if (typeof globalThis.__ALEHULISH_SERVER_URL__ === "string" && globalThis.__ALEHULISH_SERVER_URL__) {
    return globalThis.__ALEHULISH_SERVER_URL__.replace(/\/+$/, "");
  }
  if (typeof process !== "undefined" && process.env?.ALEHULISH_SERVER_URL) {
    return process.env.ALEHULISH_SERVER_URL.replace(/\/+$/, "");
  }
  if (typeof globalThis.location !== "undefined") {
    try {
      const params = new URLSearchParams(globalThis.location.search || "");
      const fromQuery = params.get("server");
      if (fromQuery) {
        return fromQuery.replace(/\/+$/, "");
      }
    } catch {
      // Ignore invalid URLSearchParams
    }
    try {
      const fromStorage = globalThis.localStorage?.getItem("alehulish_server_url");
      if (fromStorage) {
        return fromStorage.replace(/\/+$/, "");
      }
    } catch {
      // Ignore storage access errors
    }
    if (globalThis.location.origin && globalThis.location.protocol?.startsWith("http")) {
      return globalThis.location.origin.replace(/\/+$/, "");
    }
  }
  return "http://127.0.0.1:3000";
}

function requireSession() {
  if (!currentSession?.uid || !currentSession?.token) {
    throw new Error("Authentication required: sign in first.");
  }
  return currentSession;
}

function validateLocation(location) {
  if (!location || typeof location !== "object") {
    throw new Error("Location must be an object with { lat, lng }.");
  }
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new Error("Invalid latitude: must be a number between -90 and 90.");
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error("Invalid longitude: must be a number between -180 and 180.");
  }
  return { lat, lng };
}

function makeApiError(payload, fallbackMessage) {
  const err = new Error(payload?.error || payload?.message || fallbackMessage);
  if (payload?.code) {
    err.code = payload.code;
  }
  return err;
}

async function apiRequest(path, { method = "GET", body, auth = true } = {}) {
  const headers = {};
  if (auth) {
    const session = requireSession();
    headers.Authorization = `Bearer ${session.token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${getServerUrl()}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw makeApiError(payload, `Request failed with HTTP ${response.status}`);
  }
  return payload;
}

function subscribeSse(path, targetEventName, onData, onError) {
  const session = requireSession();
  const controller = new AbortController();
  let stopped = false;

  const unsubscribe = () => {
    stopped = true;
    activeWatchers.delete(unsubscribe);
    controller.abort();
  };
  activeWatchers.add(unsubscribe);

  (async () => {
    while (!stopped) {
      try {
        const response = await fetch(`${getServerUrl()}${path}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${session.token}`,
            Accept: "text/event-stream"
          },
          signal: controller.signal
        });

        if (!response.ok || !response.body) {
          const payload = await response.json().catch(() => ({}));
          throw makeApiError(payload, `Stream failed with HTTP ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!stopped) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          let splitIndex;
          while ((splitIndex = buffer.indexOf("\n\n")) !== -1) {
            const rawEvent = buffer.slice(0, splitIndex);
            buffer = buffer.slice(splitIndex + 2);

            if (!rawEvent.trim() || rawEvent.startsWith(":")) {
              continue;
            }

            let eventName = "message";
            const dataLines = [];
            for (const line of rawEvent.split("\n")) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
              }
            }

            if (dataLines.length === 0) continue;
            const parsed = JSON.parse(dataLines.join("\n"));

            if (eventName === "error") {
              if (onError) {
                onError(makeApiError(parsed, "Subscription error"));
              }
            } else if (eventName === targetEventName || eventName === "message") {
              onData(parsed);
            }
          }
        }
      } catch (err) {
        if (stopped || err?.name === "AbortError") {
          return;
        }
        if (onError) {
          onError(err);
        }
        // Brief backoff before reconnecting on transient Wi-Fi drop
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  })();

  return unsubscribe;
}

/**
 * Sign in with email and password and return user id and role.
 */
export async function signIn(email, password) {
  const result = await apiRequest("/api/auth/signin", {
    method: "POST",
    body: { email, password },
    auth: false
  });

  currentSession = {
    token: result.token,
    uid: result.uid,
    role: result.role,
    name: result.name ?? null,
    status: result.status ?? "active"
  };

  return {
    uid: currentSession.uid,
    role: currentSession.role,
    name: currentSession.name,
    status: currentSession.status
  };
}

/**
 * Sign out the current user.
 */
export async function signOutUser() {
  for (const unsubscribe of Array.from(activeWatchers)) {
    unsubscribe();
  }
  const session = currentSession;
  currentSession = null;
  if (!session?.token) return;

  await fetch(`${getServerUrl()}/api/auth/signout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.token}`
    }
  }).catch(() => {});
}

/**
 * Update helper availability status and approximate location.
 */
export async function setAvailability(status, location) {
  requireSession();
  if (!VALID_HELPER_STATUSES.has(status)) {
    throw new Error(`Invalid helper status "${status}". Expected: available, busy, or offline.`);
  }
  validateLocation(location);

  return apiRequest("/api/helpers/availability", {
    method: "POST",
    body: { status, location }
  });
}

/**
 * Create a new SOS request, store exact location privately, and offer to nearest available helper.
 */
export async function createRequest(location) {
  requireSession();
  validateLocation(location);

  return apiRequest("/api/requests", {
    method: "POST",
    body: { location }
  });
}

/**
 * Subscribe to real-time changes on a specific request. Returns an unsubscribe function.
 */
export function watchRequest(id, callback, onError) {
  requireSession();
  return subscribeSse(
    `/api/requests/${encodeURIComponent(id)}/watch`,
    "snapshot",
    callback,
    onError
  );
}

/**
 * Subscribe to active SOS offers directed to the signed-in helper. Returns an unsubscribe function.
 */
export function watchOffers(callback, onError) {
  requireSession();
  return subscribeSse("/api/offers/watch", "offers", callback, onError);
}

/**
 * Transactionally accept a request if it is still actively offered to the signed-in helper.
 */
export async function acceptRequest(id) {
  requireSession();
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/accept`, {
    method: "POST",
    body: {}
  });
}

/**
 * Record that the currently offered helper declined the request.
 */
export async function declineRequest(id) {
  requireSession();
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/decline`, {
    method: "POST",
    body: {}
  });
}

/**
 * Offer the request to the next nearest untried helper, or set status to "none" if none remain.
 */
export async function offerNext(id, triedIds = []) {
  requireSession();
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/offer-next`, {
    method: "POST",
    body: { triedIds }
  });
}

/**
 * Cancel an active request and revoke exact location access.
 */
export async function cancelRequest(id) {
  requireSession();
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: {}
  });
}

/**
 * Read the exact location for a request (allowed only for the woman or the currently accepted helper).
 */
export async function getLocation(id) {
  requireSession();
  const res = await apiRequest(`/api/requests/${encodeURIComponent(id)}/location`, {
    method: "GET"
  });
  return res.location ?? null;
}

export default {
  signIn,
  signOutUser,
  setAvailability,
  createRequest,
  watchRequest,
  watchOffers,
  acceptRequest,
  declineRequest,
  offerNext,
  cancelRequest,
  getLocation
};
