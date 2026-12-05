# Alehulish (አለሁልሽ) — Node.js Backend (Render + Supabase)

Zero-dependency Node.js backend ([server.js](file:///home/saw/Documents/Alehulish/server.js)) + PostgreSQL database schema for **Supabase** ([schema.sql](file:///home/saw/Documents/Alehulish/schema.sql)) + one-click **Render** deployment blueprint ([render.yaml](file:///home/saw/Documents/Alehulish/render.yaml)) + local PWA ([public/](file:///home/saw/Documents/Alehulish/public/index.html)).

## Architecture
- **Backend (`server.js` on Render)**: Built-in `node:http` + `node:crypto` REST/SSE server (zero `npm install` needed), HMAC-SHA256 auth tokens, server-side 10s/60s SOS matching (`sos-engine.js`), Fayda ID & Proclamation 1321/2024 compliance (`compliance-ledger.js`), hybrid Voice AI (`gemini-voice-adapter.js`), and vetted Safety Coach RAG (`safety-coach-ai.js`).
- **Database (`supabase-store.js` + `schema.sql` on Supabase)**: Connects over HTTPS PostgREST using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`. Exact GPS coordinates in `private_locations` are encrypted at rest with AES-256-GCM and purged on cancel/complete. Falls back cleanly to in-memory mode when `SUPABASE_URL` is unset (for offline Wi-Fi demos and tests).
- **Client API (`backend.js` / `backend.local.js`)**: Works in both browsers/PWAs and Node.js. Point `window.__ALEHULISH_SERVER_URL__` or `localStorage.alehulish_server_url` to your Render URL (`https://<your-app>.onrender.com`).

## Setup & Deployment

### 1. Supabase Database
1. Create a project in [Supabase](https://supabase.com).
2. Open **SQL Editor**, paste [schema.sql](file:///home/saw/Documents/Alehulish/schema.sql), and click **Run** (creates all tables with Row-Level Security enabled).
3. From **Project Settings -> API**, copy `Project URL` (`SUPABASE_URL`) and the `service_role` secret key (`SUPABASE_SERVICE_ROLE_KEY`).

### 2. Deploy Backend to Render
1. Push this repo to GitHub and create a **Blueprint** or **Web Service** on [Render](https://render.com) using [render.yaml](file:///home/saw/Documents/Alehulish/render.yaml) (`startCommand: node server.js`, `healthCheckPath: /api/health`).
2. Add environment variables in Render:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY` (optional, for Voice SOS & Safety Coach AI)

### 3. Run Locally & Verify
```bash
npm start   # runs on http://localhost:3000 (in-memory, or Supabase if env vars are set)
npm test    # runs all 9 test suites
```
