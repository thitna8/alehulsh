-- Alehulish (አለሁልሽ) — Local Ethiopian Infrastructure Schema
-- Target: PostgreSQL 16 + PostGIS (Proclamation 1321/2024 Data Residency & Minimal Retention)
-- Note: Payments happen manually outside the system (no payment tables).

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users: identity & Fayda hash only (never plaintext National ID)
CREATE TABLE users (
  uid TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('woman', 'helper', 'admin')),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  fayda_verified BOOLEAN NOT NULL DEFAULT FALSE,
  fayda_fan_hash TEXT, -- salted SHA-256 hash of Fayda FAN
  fayda_consent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpers: approximate location + mandatory Admin manual approval (ID != character)
CREATE TABLE helpers (
  uid TEXT PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  availability TEXT NOT NULL CHECK (availability IN ('available', 'busy', 'offline')),
  approx_location GEOGRAPHY(Point, 4326),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_helpers_available_geo
  ON helpers USING GIST (approx_location)
  WHERE availability = 'available' AND approved = TRUE AND suspended = FALSE;

-- SOS Requests (metadata only; exact GPS isolated below)
CREATE TABLE sos_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  woman_id TEXT NOT NULL REFERENCES users(uid),
  woman_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL CHECK (status IN ('searching', 'offered', 'accepted', 'declined', 'cancelled', 'none', 'completed')),
  offered_helper_id TEXT REFERENCES users(uid),
  accepted_helper_id TEXT REFERENCES users(uid),
  approx_location GEOGRAPHY(Point, 4326),
  distance_km NUMERIC(7, 2),
  offer_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- Exact Survivor Location (encrypted at rest, strictly purged on cancel/complete/TTL)
CREATE TABLE sos_private_locations (
  request_id UUID PRIMARY KEY REFERENCES sos_requests(id) ON DELETE CASCADE,
  encrypted_coords BYTEA NOT NULL, -- AES-256-GCM encrypted { lat, lng }
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Non-PII Audit Logs (Proclamation 1321/2024: no survivor exact GPS, no DV notes, no chat logs)
CREATE TABLE non_pii_access_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  target_id TEXT NOT NULL,
  outcome TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
