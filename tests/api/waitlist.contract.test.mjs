// Contract tests for POST /api/waitlist, run against the real route handler with a simulated database.
// Run: pnpm test:api   (no network, no DATABASE_URL needed)
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "postgres://simulated.invalid/test";
const fake = (globalThis.__fakeNeon ??= { behavior: "ok", calls: [], urls: [] });
const route = await import("../../src/app/api/waitlist/route.ts");

let ipCounter = 0;
beforeEach(() => {
  fake.behavior = "ok";
  fake.calls.length = 0;
});

// Each test gets its own client address so the per-IP rate limiter never leaks between tests.
function post(body, { headers = {}, ip = `10.0.0.${++ipCounter}` } = {}) {
  return route.POST(
    new Request("http://localhost/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

async function expectError(res, status, error) {
  assert.equal(res.status, status);
  assert.deepEqual(await res.json(), { success: false, error });
}

test("valid email is stored and answers { success: true }", async () => {
  const res = await post({ email: "person@example.com" });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { success: true });
  assert.equal(fake.calls.length, 1);
  assert.match(fake.calls[0].text, /INSERT INTO waitlist \(email\) VALUES \(\?\)/);
  assert.deepEqual(fake.calls[0].values, ["person@example.com"]);
});

test("duplicate email (Postgres 23505) is a success with already_registered", async () => {
  fake.behavior = "duplicate";
  const res = await post({ email: "again@example.com" });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { success: true, message: "already_registered" });
});

test("database failure maps to 500 server_error without leaking details", async () => {
  fake.behavior = "error";
  await expectError(await post({ email: "x@example.com" }), 500, "server_error");
});

for (const [label, body] of [
  ["missing email", {}],
  ["non-string email", { email: 42 }],
  ["malformed email", { email: "not-an-email" }],
  ["double-dot domain", { email: "a@b..c" }],
  ["trailing-dot domain", { email: "name@example.com." }],
  ["over-long email", { email: `${"a".repeat(250)}@example.com` }],
  ["JSON null", null],
]) {
  test(`invalid input (${label}) is 400 invalid_email and never hits the DB`, async () => {
    await expectError(await post(body), 400, "invalid_email");
    assert.equal(fake.calls.length, 0);
  });
}

test("unparseable JSON is 400 invalid_json", async () => {
  await expectError(await post("{nope"), 400, "invalid_json");
});

test("non-JSON content type is 415 unsupported_media_type", async () => {
  await expectError(
    await post("email=a@b.co", { headers: { "content-type": "text/plain" } }),
    415,
    "unsupported_media_type",
  );
});

test("declared oversize body is 413 payload_too_large", async () => {
  await expectError(await post({ email: "a@b.co" }, { headers: { "content-length": "4096" } }), 413, "payload_too_large");
});

test("actual oversize body without a matching Content-Length is 413", async () => {
  await expectError(await post({ email: "a@b.co", pad: "x".repeat(3000) }), 413, "payload_too_large");
  assert.equal(fake.calls.length, 0);
});

test("ninth request from one client in the window is 429 with Retry-After", async () => {
  const ip = "192.0.2.77";
  for (let i = 0; i < 8; i++) assert.equal((await post({ email: `n${i}@example.com` }, { ip })).status, 200);
  const res = await post({ email: "n9@example.com" }, { ip });
  assert.equal(res.headers.get("retry-after"), "600");
  await expectError(res, 429, "rate_limited");
});

for (const method of ["GET", "PUT", "PATCH", "DELETE"]) {
  test(`${method} is 405 with an Allow header`, async () => {
    const res = route[method]();
    assert.equal(res.headers.get("allow"), "POST, OPTIONS");
    await expectError(res, 405, "method_not_allowed");
  });
}
