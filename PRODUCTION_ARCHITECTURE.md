# Alehulish (አለሁልሽ) — Core Production SOS Backend Upgrade

This document maps the local executable production engine (`sos-engine.js` + `server.js`) to a production cloud deployment so SOS matching, timers, push alerts, live location streaming, and emergency-contact notifications continue reliably even if the woman's phone locks, loses signal, or loses battery.

## 1. Server-Side Matching & Timers
- **Local Engine (`sos-engine.js`)**:
  - `createRequest(location, { serverManaged: true })` delegates the **10-second per-helper rotation** and **60-second fallback trigger** to the server (`startServerManagedTimers` / `scheduleOfferRotation`).
  - `withRequestLock(requestId, fn)` serializes `accept`, `decline`, `offer-next`, `cancel`, `complete`, and `updateLocation` per request ID to prevent split-brain or double-accept races.
- **Production Cloud Equivalent**:
  - **Cloud Functions v2 + Cloud Tasks** (or **Node worker + Redis BullMQ**):
    - On `requests/{id}` creation, enqueue a Cloud Task delayed `+10s` (`rotateOfferTask`) and a second Cloud Task delayed `+60s` (`fallbackPromptTask`).
    - Each task runs a Firestore `runTransaction` verifying `status == "offered"` and `offerExpiresAt <= now` before advancing to the next nearest helper or setting `fallbackTriggered = true`.
    - Helper `accept` and `decline` run inside Firestore `runTransaction` (matching `firestore.rules`).

## 2. High-Priority Push Notifications (FCM / APNs) + VoIP Wake-Up
- **Local Engine (`sos-engine.js`)**:
  - `POST /api/devices/register` registers `{ platform, pushToken, voipToken }`.
  - `dispatchHelperOfferPush` builds high-priority payloads (`fcm_high_priority`, `apns_critical`, `voip_pushkit`).
  - **Privacy Invariant**: Push payloads contain only `{ requestId, distanceKm, approxLocation, offerExpiresAt }` — exact GPS coordinates are never transmitted in push payloads.
- **Production Cloud Equivalent**:
  - Send via **Firebase Cloud Messaging HTTP v1** (`android.priority = "HIGH"`, `ttl = "10s"`) and **Apple Push Notification service (APNs)** (`apns-push-type: "voip"` / CallKit for critical full-screen wake-up on iOS, or `interruption-level: "time-sensitive"`/`"critical"`).

## 3. Live Location Streaming & Auto-Expiry
- **Local Engine (`sos-engine.js`)**:
  - `POST /api/requests/:id/location` (`updateLocation`) accepts woman GPS updates while active and updates `privateLocations` + rounded `approxLocation`.
  - `GET /api/requests/:id/location/watch` (`watchLocation`) streams exact GPS updates via SSE only when `canReadPrivateLocation(req, uid)` holds (`womanId` or `status == "accepted" && acceptedHelperId == uid`).
  - `cancelRequest` / `completeRequest` calls `purgeAndRevokeRequest(id)`, deleting `privateLocations`, revoking tracking tokens, and closing helper streams with `permission-denied`.
- **Production Cloud Equivalent**:
  - Write live coordinates to `requests/{id}/private/location` (protected by `firestore.rules`) or Redis Geo/PubSub with a short TTL.
  - On `status` transition to `cancelled` or `completed`, a Firestore `onDocumentUpdated` Cloud Function immediately deletes `requests/{id}/private/location` and sets an automatic Firestore TTL (`expireAt`) as a safety backstop.

## 4. Emergency Contacts Auto-Alert (SMS / Voice API)
- **Local Engine (`sos-engine.js`)**:
  - `POST /api/contacts` stores up to 5 pre-approved emergency contacts (`{ name, phone, channel: "sms" | "voice" | "both" }`).
  - After the short cancel countdown (`contactAlertDelayMs`), `dispatchEmergencyContactAlerts` generates scoped, expiring tracking tokens (`/api/track/:token`) and logs SMS/Voice dispatches.
  - `GET /api/track/:token` returns live tracking only while the request is active and non-revoked; `cancelRequest` / `completeRequest` immediately revokes tokens (`HTTP 410`).
- **Production Cloud Equivalent**:
  - Dispatch via local Ethiopian SMS/Voice aggregator (or Twilio Programmable Messaging / Voice) after the Cloud Task cancel-countdown task completes without cancellation, pointing to a signed HTTPS tracking route backed by the same token revocation check.

## 5. Identity, Admin Approval & Proclamation 1321/2024 Compliance
- **Fayda National ID Verification** (`compliance-ledger.js`):
  - `POST /api/fayda/verify` requires `consentGranted === true` and stores only a salted SHA-256 hash of the Fayda FAN (never plaintext ID numbers).
  - Unverified women are never blocked (`createRequest` carries `womanVerified: false`).
  - Helpers verified via Fayda enter/remain in the Admin manual approval queue (`approved: false` until reviewed) because ID confirms identity, not character.
- **Manual Payments Outside System**:
  - No payment gateway, subscription billing, payout settlement, or fee-waiver processing is integrated into the backend.
- **Local Ethiopian Hosting (Proclamation No. 1321/2024)**:
  - [schema.sql](file:///home/saw/Documents/Alehulish/schema.sql) defines the PostgreSQL + PostGIS target schema for local Ethiopian infrastructure hosting, with encrypted survivor location blobs, TTL/auto-purge on completion/cancellation, and non-PII admin audit logs.
