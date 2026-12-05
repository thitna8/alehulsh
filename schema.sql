-- Alehulish (አለሁልሽ) — Supabase PostgreSQL Schema
-- Paste and run in Supabase Dashboard -> SQL Editor.
-- Note: Row-Level Security (RLS) is enabled on every table with zero anon access;
-- only the Render Node.js backend (using SUPABASE_SERVICE_ROLE_KEY) accesses tables.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (no plaintext national IDs)
CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('woman', 'helper', 'admin')),
  status TEXT NOT NULL DEFAULT 'active',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  fayda_fan_hash TEXT,
  fayda_verified_at BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Helpers (approximate area + admin manual approval)
CREATE TABLE IF NOT EXISTS helpers (
  uid TEXT PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('available', 'busy', 'offline')),
  approx_lat DOUBLE PRECISION,
  approx_lng DOUBLE PRECISION,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  fayda_verified_at BIGINT,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_helpers_available
  ON helpers (status, approved, suspended);

-- 3. SOS Requests (exact GPS is NEVER stored in this table)
CREATE TABLE IF NOT EXISTS requests (
  id UUID PRIMARY KEY,
  woman_id TEXT NOT NULL REFERENCES users(uid),
  woman_verified BOOLEAN NOT NULL DEFAULT FALSE,
  server_managed BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL CHECK (status IN ('searching', 'offered', 'accepted', 'declined', 'cancelled', 'none', 'completed')),
  offered_helper_id TEXT,
  accepted_helper_id TEXT,
  tried_helper_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  declined_helper_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  involved_helper_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  distance_km DOUBLE PRECISION,
  approx_lat DOUBLE PRECISION,
  approx_lng DOUBLE PRECISION,
  offer_expires_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  accepted_at BIGINT,
  cancelled_at BIGINT,
  completed_at BIGINT,
  fallback_triggered BOOLEAN NOT NULL DEFAULT FALSE,
  fallback_triggered_at BIGINT,
  emergency_contacts_alerted_at BIGINT
);

-- 4. Private Exact Locations (AES-256-GCM encrypted at rest; purged immediately on cancel/complete)
CREATE TABLE IF NOT EXISTS private_locations (
  request_id UUID PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE,
  encrypted_payload TEXT NOT NULL,
  iv TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  updated_at BIGINT NOT NULL
);

-- 5. Safety Reports Queue (Admin review)
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES users(uid),
  helper_id TEXT NOT NULL REFERENCES users(uid),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution TEXT,
  resolved_by TEXT,
  created_at BIGINT NOT NULL,
  resolved_at BIGINT
);

-- 6. Non-PII Audit Logs (never stores survivor GPS, DV notes, or chat text)
CREATE TABLE IF NOT EXISTS access_logs (
  id TEXT PRIMARY KEY,
  event TEXT NOT NULL,
  actor_uid TEXT NOT NULL,
  target_id TEXT NOT NULL,
  outcome TEXT NOT NULL,
  at BIGINT NOT NULL
);

-- Lock down all tables against direct browser/anon access
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE helpers ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_logs ENABLE ROW LEVEL SECURITY;
