import crypto from "node:crypto";

/**
 * Zero-dependency Supabase PostgREST persistence adapter using Node built-in fetch.
 * - Active when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are configured (e.g. on Render).
 * - Transparently no-ops when unset so local/offline tests run completely in-memory.
 * - Encrypts private survivor coordinates with AES-256-GCM before writing to Supabase.
 */
export function createSupabaseStore({
  url = process.env.SUPABASE_URL,
  serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY,
  fetchImpl = globalThis.fetch,
  encryptionSecret = process.env.DATA_ENCRYPTION_KEY || "alehulish-local-proclamation-1321-key"
} = {}) {
  const baseUrl = typeof url === "string" ? url.trim().replace(/\/+$/, "") : "";
  const apiKey = typeof serviceRoleKey === "string" ? serviceRoleKey.trim() : "";
  const enabled = Boolean(baseUrl && apiKey && typeof fetchImpl === "function");
  const aesKey = crypto.createHash("sha256").update(encryptionSecret).digest();

  function hashPassword(password) {
    return crypto.createHash("sha256").update(String(password || "")).digest("hex");
  }

  function encryptCoords(loc) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv);
    const encrypted = Buffer.concat([
      cipher.update(Buffer.from(JSON.stringify({ lat: loc.lat, lng: loc.lng }), "utf8")),
      cipher.final()
    ]);
    return {
      encrypted_payload: encrypted.toString("base64"),
      iv: iv.toString("base64"),
      auth_tag: cipher.getAuthTag().toString("base64")
    };
  }

  function decryptCoords(row) {
    const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, Buffer.from(row.iv, "base64"));
    decipher.setAuthTag(Buffer.from(row.auth_tag, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(row.encrypted_payload, "base64")),
      decipher.final()
    ]);
    const parsed = JSON.parse(decrypted.toString("utf8"));
    return { lat: parsed.lat, lng: parsed.lng, updatedAt: row.updated_at };
  }

  async function rest(path, { method = "GET", body, prefer } = {}) {
    if (!enabled) return null;
    const headers = {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (prefer) {
      headers.Prefer = prefer;
    }

    const res = await fetchImpl(`${baseUrl}/rest/v1/${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Supabase REST ${method} ${path} failed (${res.status}): ${text}`);
    }
    const raw = await res.text();
    return raw ? JSON.parse(raw) : null;
  }

  function mapRequestToRow(id, doc) {
    return {
      id,
      woman_id: doc.womanId,
      woman_verified: Boolean(doc.womanVerified),
      server_managed: Boolean(doc.serverManaged),
      status: doc.status,
      offered_helper_id: doc.offeredHelperId ?? null,
      accepted_helper_id: doc.acceptedHelperId ?? null,
      tried_helper_ids: doc.triedHelperIds ?? [],
      declined_helper_ids: doc.declinedHelperIds ?? [],
      involved_helper_ids: doc.involvedHelperIds ?? [],
      distance_km: doc.distanceKm ?? null,
      approx_lat: doc.approxLocation?.lat ?? null,
      approx_lng: doc.approxLocation?.lng ?? null,
      offer_expires_at: doc.offerExpiresAt ?? null,
      created_at: doc.createdAt,
      updated_at: doc.updatedAt,
      accepted_at: doc.acceptedAt ?? null,
      cancelled_at: doc.cancelledAt ?? null,
      completed_at: doc.completedAt ?? null,
      fallback_triggered: Boolean(doc.fallbackTriggered),
      fallback_triggered_at: doc.fallbackTriggeredAt ?? null,
      emergency_contacts_alerted_at: doc.emergencyContactsAlertedAt ?? null
    };
  }

  function mapRowToRequest(row) {
    return {
      womanId: row.woman_id,
      womanVerified: Boolean(row.woman_verified),
      serverManaged: Boolean(row.server_managed),
      status: row.status,
      offeredHelperId: row.offered_helper_id ?? null,
      acceptedHelperId: row.accepted_helper_id ?? null,
      triedHelperIds: Array.isArray(row.tried_helper_ids) ? row.tried_helper_ids : [],
      declinedHelperIds: Array.isArray(row.declined_helper_ids) ? row.declined_helper_ids : [],
      involvedHelperIds: Array.isArray(row.involved_helper_ids) ? row.involved_helper_ids : [],
      distanceKm: row.distance_km ?? null,
      approxLocation:
        typeof row.approx_lat === "number" && typeof row.approx_lng === "number"
          ? { lat: row.approx_lat, lng: row.approx_lng }
          : null,
      offerExpiresAt: row.offer_expires_at ?? null,
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
      acceptedAt: row.accepted_at ? Number(row.accepted_at) : null,
      cancelledAt: row.cancelled_at ? Number(row.cancelled_at) : null,
      completedAt: row.completed_at ? Number(row.completed_at) : null,
      fallbackTriggered: Boolean(row.fallback_triggered),
      fallbackTriggeredAt: row.fallback_triggered_at ? Number(row.fallback_triggered_at) : null,
      emergencyContactsAlertedAt: row.emergency_contacts_alerted_at
        ? Number(row.emergency_contacts_alerted_at)
        : null
    };
  }

  async function upsertUser(user) {
    if (!enabled) return;
    await rest("users?on_conflict=uid", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: {
        uid: user.uid,
        email: user.email,
        password_hash: user.passwordHash || hashPassword(user.password),
        name: user.name,
        role: user.role,
        status: user.status || "active",
        verified: Boolean(user.verified)
      }
    });
  }

  async function upsertHelper(uid, data) {
    if (!enabled) return;
    await rest("helpers?on_conflict=uid", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: {
        uid,
        status: data.status,
        approx_lat: data.location?.lat ?? null,
        approx_lng: data.location?.lng ?? null,
        approved: data.approved !== false,
        suspended: data.suspended === true,
        fayda_verified_at: data.faydaVerifiedAt ?? null,
        updated_at: data.updatedAt || Date.now()
      }
    });
  }

  async function upsertRequest(id, doc) {
    if (!enabled) return;
    await rest("requests?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: mapRequestToRow(id, doc)
    });
  }

  async function upsertPrivateLocation(requestId, loc) {
    if (!enabled) return;
    const encrypted = encryptCoords(loc);
    await rest("private_locations?on_conflict=request_id", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: {
        request_id: requestId,
        ...encrypted,
        updated_at: loc.updatedAt || Date.now()
      }
    });
  }

  async function deletePrivateLocation(requestId) {
    if (!enabled) return;
    await rest(`private_locations?request_id=eq.${encodeURIComponent(requestId)}`, {
      method: "DELETE"
    });
  }

  async function upsertReport(report) {
    if (!enabled) return;
    await rest("reports?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: {
        id: report.id,
        request_id: report.requestId,
        reporter_id: report.reporterId,
        helper_id: report.helperId,
        reason: report.reason,
        status: report.status,
        resolution: report.resolution ?? null,
        resolved_by: report.resolvedBy ?? null,
        created_at: report.createdAt,
        resolved_at: report.resolvedAt ?? null
      }
    });
  }

  async function insertAccessLog(log) {
    if (!enabled) return;
    await rest("access_logs", {
      method: "POST",
      body: log
    });
  }

  async function hydrateOrSeed({ usersByEmail, usersByUid, helpers, requests, privateLocations, reports, accessLogs }) {
    if (!enabled) return { hydrated: false };

    const dbUsers = (await rest("users?select=*")) || [];
    if (dbUsers.length === 0) {
      for (const user of usersByUid.values()) {
        await upsertUser(user);
      }
      for (const [uid, helperData] of helpers.entries()) {
        await upsertHelper(uid, helperData);
      }
      return { hydrated: true, seeded: true };
    }

    for (const row of dbUsers) {
      const existing = usersByUid.get(row.uid);
      const userObj = {
        uid: row.uid,
        email: row.email.toLowerCase(),
        password: existing?.password,
        passwordHash: row.password_hash,
        name: row.name,
        role: row.role,
        status: row.status,
        verified: Boolean(row.verified)
      };
      usersByEmail.set(userObj.email, userObj);
      usersByUid.set(userObj.uid, userObj);
    }

    const dbHelpers = (await rest("helpers?select=*")) || [];
    for (const row of dbHelpers) {
      helpers.set(row.uid, {
        status: row.status,
        location:
          typeof row.approx_lat === "number" && typeof row.approx_lng === "number"
            ? { lat: row.approx_lat, lng: row.approx_lng }
            : null,
        approved: row.approved !== false,
        suspended: row.suspended === true,
        faydaVerifiedAt: row.fayda_verified_at ? Number(row.fayda_verified_at) : null,
        updatedAt: Number(row.updated_at)
      });
    }

    const dbRequests = (await rest("requests?select=*")) || [];
    for (const row of dbRequests) {
      requests.set(row.id, mapRowToRequest(row));
    }

    const dbLocations = (await rest("private_locations?select=*")) || [];
    for (const row of dbLocations) {
      try {
        privateLocations.set(row.request_id, decryptCoords(row));
      } catch {
        // Ignore undecryptable legacy rows
      }
    }

    const dbReports = (await rest("reports?select=*")) || [];
    for (const row of dbReports) {
      reports.set(row.id, {
        id: row.id,
        requestId: row.request_id,
        reporterId: row.reporter_id,
        helperId: row.helper_id,
        reason: row.reason,
        status: row.status,
        resolution: row.resolution ?? null,
        resolvedBy: row.resolved_by ?? null,
        createdAt: Number(row.created_at),
        resolvedAt: row.resolved_at ? Number(row.resolved_at) : null
      });
    }

    const dbLogs = (await rest("access_logs?select=*&order=at.desc&limit=100")) || [];
    accessLogs.splice(
      0,
      accessLogs.length,
      ...dbLogs.map((l) => ({
        id: l.id,
        event: l.event,
        actorUid: l.actor_uid,
        targetId: l.target_id,
        outcome: l.outcome,
        at: Number(l.at)
      }))
    );

    return { hydrated: true, seeded: false };
  }

  return {
    enabled,
    hashPassword,
    encryptCoords,
    decryptCoords,
    upsertUser,
    upsertHelper,
    upsertRequest,
    upsertPrivateLocation,
    deletePrivateLocation,
    upsertReport,
    insertAccessLog,
    hydrateOrSeed
  };
}
