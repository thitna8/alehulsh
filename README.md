# Alehulish (አለሁልሽ) — Firebase Backend

Backend module (`backend.js`) and Cloud Firestore security rules (`firestore.rules`) for the Alehulish women's safety SOS prototype.

## Files
- `firebaseConfig.js` — Firebase Web SDK initialization (`app`, `auth`, `db`) for `alehulish-8cc6b` (safe for React Native / Expo & Web; no service account keys).
- `backend.js` — All 10+1 backend functions for the woman and helper screens (Firebase).
- `backend.local.js` — Zero-install drop-in replacement for `backend.js` with the exact same API, talking to `server.js` over HTTP/SSE.
- `server.js` — Zero-dependency local Node.js (`node:http`) server implementing the same nearest-helper matching, transactional accept/decline, and exact-location privacy rules as `firestore.rules`.
- `firestore.rules` — Locked-down Firestore security rules (copy into **Firestore Database -> Rules** in Firebase Console and click **Publish**).
- `seed.js` — Seeds `users/{uid}` and `helpers/{uid}` for test accounts while Firestore is in test mode.
- `test_backend.js` — Verifies nearest-helper matching, decline/next-helper fallback, no-helper `"none"` state, stale/cancelled offer rejection, and exact-location privacy against Firebase.
- `test_local.js` — Runs the full backend & privacy test suite against `server.js` + `backend.local.js` with zero internet or npm install.

## Local Zero-Install Demo (Wi-Fi / Hotspot, No Internet Needed)
1. Start the local server (requires Node.js, zero `npm install`):
   ```bash
   node server.js
   ```
   It prints your local and Wi-Fi LAN URLs (e.g., `http://192.168.x.x:3000`) and pre-seeds `woman@alehulish.test`, `helper1@alehulish.test`, and `helper2@alehulish.test` (password: `Test1234!`).
2. Run the automated verification suite:
   ```bash
   node test_local.js
   ```
3. In your frontend/PWA, import from `./backend.local.js` (and optionally set `window.__ALEHULISH_SERVER_URL__` or `?server=http://<LAN-IP>:3000` if served from a different port). Swap back to `./backend.js` with zero API changes when using Firebase.

## Setup Order
1. In Firebase Console:
   - Enable **Authentication -> Email/Password** and add test users:
     - `woman@alehulish.test`
     - `helper1@alehulish.test`
     - `helper2@alehulish.test`
   - Create **Firestore Database** in **test mode**.
2. Install dependencies and seed test profiles (while still in test mode):
   ```bash
   npm install
   npm run seed
   ```
3. Lock down Firestore by pasting `firestore.rules` into **Firestore Database -> Rules** and clicking **Publish**.
4. Run the verification suite against the locked-down database:
   ```bash
   npm test
   ```

## `backend.js` API
- `signIn(email, password)` -> `{ uid, role, name, status }`
- `signOutUser()` -> `void`
- `setAvailability(status, location)` -> updates `helpers/{uid}` with rounded approximate location
- `createRequest(location)` -> creates `requests/{id}` + `requests/{id}/private/location` and offers nearest available helper
- `watchRequest(id, callback, onError)` -> returns `unsubscribe()`
- `watchOffers(callback, onError)` -> returns `unsubscribe()` (receives active offers for signed-in helper)
- `acceptRequest(id)` -> transactional accept (fails if already taken, stale, or cancelled)
- `declineRequest(id)` -> transactional decline
- `offerNext(id, triedIds)` -> offers next nearest untried helper, or sets `status: "none"`
- `cancelRequest(id)` -> sets `status: "cancelled"` and revokes helper access to `private/location`
- `getLocation(id)` -> reads `requests/{id}/private/location` (allowed only for the woman and the currently accepted helper)
