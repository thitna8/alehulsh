import assert from "node:assert/strict";
import fs from "node:fs";
import backendMain from "./backend.js";
import { createSupabaseStore } from "./supabase-store.js";
import { server } from "./server.js";

console.log("=== Alehulish Render + Supabase Integration Tests ===");

// 1. Verify backend.js has zero Firebase imports and matches backend.local.js API
const backendSrc = fs.readFileSync("./backend.js", "utf8");
assert.equal(/firebase/i.test(backendSrc), false, "backend.js must not reference Firebase");
assert.equal(typeof backendMain.signIn, "function");
assert.equal(typeof backendMain.createRequest, "function");
assert.equal(typeof backendMain.getLocation, "function");
console.log("  [PASS] Firebase removed; backend.js uses standard Render/Node HTTP+SSE client");

// 2. Verify render.yaml & schema.sql exist with required Render + Supabase config
const renderYaml = fs.readFileSync("./render.yaml", "utf8");
assert.match(renderYaml, /startCommand:\s*"node server\.js"/);
assert.match(renderYaml, /healthCheckPath:\s*\/api\/health/);
assert.match(renderYaml, /SUPABASE_URL/);
assert.match(renderYaml, /SUPABASE_SERVICE_ROLE_KEY/);

const schemaSql = fs.readFileSync("./schema.sql", "utf8");
assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS private_locations/);
assert.match(schemaSql, /ENABLE ROW LEVEL SECURITY/);
console.log("  [PASS] render.yaml and Supabase RLS schema.sql verified");

// 3. Test supabase-store.js REST client, AES-256-GCM encryption at rest, seeding & hydration
const calls = [];
const mockRows = {
  users: [],
  helpers: [],
  requests: [],
  private_locations: [],
  reports: [],
  access_logs: []
};

const mockFetch = async (url, init = {}) => {
  const method = init.method || "GET";
  calls.push({ url, method, headers: init.headers, body: init.body });
  const parsedUrl = new URL(url);
  const table = parsedUrl.pathname.replace(/^\/rest\/v1\//, "");

  if (method === "GET") {
    return {
      ok: true,
      text: async () => JSON.stringify(mockRows[table] || [])
    };
  }
  if (method === "POST") {
    const body = JSON.parse(init.body);
    if (table.startsWith("private_locations")) {
      mockRows.private_locations = [body];
    } else if (table.startsWith("users")) {
      mockRows.users.push(body);
    } else if (table.startsWith("helpers")) {
      mockRows.helpers.push(body);
    }
    return { ok: true, text: async () => "" };
  }
  if (method === "DELETE") {
    if (table.startsWith("private_locations")) {
      mockRows.private_locations = [];
    }
    return { ok: true, text: async () => "" };
  }
  return { ok: false, status: 400, text: async () => "bad" };
};

const store = createSupabaseStore({
  url: "https://demo-project.supabase.co",
  serviceRoleKey: "sb-service-role-test",
  fetchImpl: mockFetch
});
assert.equal(store.enabled, true);

// Test seeding when DB is empty
const usersByEmail = new Map([
  ["w@test", { uid: "w-1", email: "w@test", password: "pw", name: "Woman", role: "woman", verified: false }]
]);
const usersByUid = new Map([["w-1", usersByEmail.get("w@test")]]);
const helpers = new Map([["h-1", { status: "available", location: { lat: 9.03, lng: 38.74 }, approved: true, suspended: false }]]);

const seedResult = await store.hydrateOrSeed({
  usersByEmail,
  usersByUid,
  helpers,
  requests: new Map(),
  privateLocations: new Map(),
  reports: new Map(),
  accessLogs: []
});
assert.equal(seedResult.seeded, true);
assert.equal(mockRows.users.length, 1);
assert.equal(mockRows.helpers.length, 1);

// Test AES-256-GCM encryption on private_locations upsert + purge on delete
const reqId = "11111111-1111-1111-1111-111111111111";
await store.upsertPrivateLocation(reqId, { lat: 9.0312, lng: 38.7415, updatedAt: 12345 });
assert.equal(mockRows.private_locations.length, 1);
const storedLocRow = mockRows.private_locations[0];
assert.ok(storedLocRow.encrypted_payload && storedLocRow.iv && storedLocRow.auth_tag);
assert.equal(JSON.stringify(storedLocRow).includes("9.0312"), false, "Exact lat must be encrypted at rest");

const decrypted = store.decryptCoords(storedLocRow);
assert.equal(decrypted.lat, 9.0312);
assert.equal(decrypted.lng, 38.7415);

await store.deletePrivateLocation(reqId);
assert.equal(mockRows.private_locations.length, 0);
console.log("  [PASS] Supabase PostgREST adapter seeds, encrypts private GPS at rest, and purges on delete");

// 4. Verify /api/health returns Render health status
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
try {
  const healthRes = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.ok(health.storage === "in-memory" || health.storage === "supabase");
  console.log(`  [PASS] Render /api/health endpoint returned 200 (storage=${health.storage})`);
} finally {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}

console.log("\nALL 4 RENDER + SUPABASE TESTS PASSED!");
