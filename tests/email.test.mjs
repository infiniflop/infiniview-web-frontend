import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { EMAIL_RE } from "../src/lib/site/email.ts";

test("waitlist requires nonempty parts around dots in unquoted mailbox names", () => {
  const invalid = [
    ".alex@example.com", "alex.@example.com", "alex..smith@example.com",
    "a,b@example.com", "a;b@example.com", "<a@example.com>", "a\0b@example.com",
  ];
  assert.deepEqual(invalid.filter((email) => EMAIL_RE.test(email)), []);
  assert.match("alex.smith+team@example.com", EMAIL_RE);
  assert.match('"alex..smith"@example.com', EMAIL_RE);
});

// Run the route's actual statements against an isolated in-memory database.
export let neon;

async function mockWaitlist(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const plans = [];
  neon = () => (parts, ...params) => {
    const sql = parts.join("?");
    if (/INSERT INTO waitlist/i.test(sql)) {
      plans.push(db.prepare("EXPLAIN QUERY PLAN " + sql).all(...params).map(row => row.detail));
    }
    return db.prepare(sql).all(...params);
  };
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "@/lib/site/email") {
        return nextResolve(new URL("../src/lib/site/email.ts", import.meta.url).href, context);
      }
      if (specifier === "@neondatabase/serverless") {
        return { shortCircuit: true, url: import.meta.url };
      }
      return nextResolve(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const { POST } = await import("../src/app/api/waitlist/route.ts");
  t.mock.property(process, "env", { DATABASE_URL: "mock", RESEND_API_KEY: "mock" });
  const send = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "mock" }));
  return { POST, send, db, plans };
}

test("registration uses an indexed lookup even with legacy case duplicates", async t => {
  const { POST, send, db, plans } = await mockWaitlist(t);
  db.exec(`
    CREATE TABLE waitlist (email text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP);
    INSERT INTO waitlist (email) VALUES ('First@Example.com'), ('FIRST@example.com');
  `);
  const response = await POST(new Request("http://localhost/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "192.0.2.201" },
    body: JSON.stringify({ email: "first@example.com", consent: true, country: "US" }),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true, message: "already_registered" });
  assert.equal(send.mock.callCount(), 0);
  assert.equal(db.prepare("SELECT count(*) AS count FROM waitlist").get().count, 2);
  assert.equal(plans.length, 1);
  assert.match(plans[0].join("\n"), /SEARCH waitlist USING (?:COVERING )?INDEX/);
});

test("production waitlist requires trusted US location and consent before persistence", async t => {
  const { POST, send } = await mockWaitlist(t);
  process.env.VERCEL_ENV = "production";
  const email = "person@example.com";
  let ip = 0;
  async function submit(country, body, headers = {}) {
    const form = body instanceof URLSearchParams;
    return POST(new Request("https://infiniview.dev/api/waitlist", {
      method: "POST",
      headers: {
        host: "infiniview.dev", "x-real-ip": "192.0.2." + ++ip,
        ...(form ? { origin: "https://infiniview.dev" } : { "content-type": "application/json" }),
        ...(country ? { "x-vercel-ip-country": country } : {}),
        ...headers,
      },
      body: form ? body : JSON.stringify(body),
    }));
  }
  const valid = { email, consent: true, country: "US" };
  delete process.env.VERCEL;
  assert.equal((await submit("US", valid)).status, 403);
  process.env.VERCEL = "1";
  for (const country of [null, "CA", "US, CA", "XX"]) {
    assert.equal((await submit(country, valid)).status, 403);
    assert.equal((await submit(country, new URLSearchParams({ email, usConsent: "US" }))).status, 403);
  }
  assert.equal((await submit("US", new URLSearchParams({ email }))).status, 403);
  assert.equal((await submit("US", { email }, { authorization: "Bearer invalid" })).status, 403);
  assert.equal((await submit("US", { ...valid, consent: false })).status, 403);
  assert.equal(send.mock.callCount(), 0);
  process.env.RESEND_FROM_EMAIL = "updates@example.com";
  assert.equal((await submit("US", valid)).status, 200);
  assert.equal((await submit("US", new URLSearchParams({ email, usConsent: "US" }))).status, 200);
  assert.equal(send.mock.callCount(), 1);
});

test("case variants share one registration even if confirmation fails", async t => {
  const { POST, send, db } = await mockWaitlist(t);
  process.env.RESEND_FROM_EMAIL = "updates@example.com";
  const warn = t.mock.method(console, "warn", () => {});
  send.mock.mockImplementation(async () => { throw new Error("offline"); });
  const submit = async email => {
    const response = await POST(new Request("http://localhost/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "192.0.2.100" },
      body: JSON.stringify({ email, consent: true, country: "US" }),
    }));
    assert.equal(response.status, 200);
    return response.json();
  };
  const duplicate = { success: true, message: "already_registered" };
  const results = await Promise.all([submit("  Alex@Example.COM "), submit("ALEX@example.com")]);
  assert.deepEqual(new Set(results), new Set([{ success: true }, duplicate]));
  assert.equal(warn.mock.callCount(), 1);
  assert.deepEqual(JSON.parse(send.mock.calls[0].arguments[1].body).to, ["alex@example.com"]);
  assert.deepEqual(await submit("alex@example.com"), duplicate);

  db.exec("INSERT INTO waitlist (email) VALUES ('Legacy@Example.com')");
  assert.deepEqual(await submit("legacy@example.com"), duplicate);
  const rows = db.prepare("SELECT email FROM waitlist ORDER BY email").all();
  assert.deepEqual(rows.map(row => row.email), ["Legacy@Example.com", "alex@example.com"]);
  assert.equal(send.mock.callCount(), 1);
});

test("waitlist confirmations use the verified default or a configured Resend sender", async (t) => {
  const { POST, send } = await mockWaitlist(t);
  const warn = t.mock.method(console, "warn", () => {});
  const defaultSender = "Infiniview <updates@sys.infiniview.dev>";
  const invalid = [
    undefined,
    "",
    "   ",
    "updates@example.com\r\nBcc: other@example.com",
    "Team\rName <updates@example.com>",
    "Team\nName <updates@example.com>",
    "updates@example.com\n",
    "Team\x00Name <updates@example.com>",
    "up\x1fdates@example.com",
    "updates@example.com\x7f",
    "not-an-email",
    "Team <updates@example>",
    "<updates@example.com>",
    "Team <<updates@example.com>>",
    "Team > Name <updates@example.com>",
    "Team <updates@example.com> extra",
    "updates@example.com,",
  ];
  const cases = [
    [" updates@example.com ", "updates@example.com", false],
    [" Launch Team <updates@example.com> ", "Launch Team <updates@example.com>", false],
    [defaultSender, defaultSender, false],
    ...invalid.map((value) => [value, defaultSender, true]),
  ];
  for (const [index, [configured, expected, shouldWarn]] of cases.entries()) {
    if (configured === undefined) delete process.env.RESEND_FROM_EMAIL;
    else process.env.RESEND_FROM_EMAIL = configured;
    send.mock.resetCalls();
    warn.mock.resetCalls();
    const response = await POST(
      new Request("http://localhost/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": `192.0.2.${index + 1}` },
        body: JSON.stringify({ email: `alex${index}@example.com`, consent: true, country: "US" }),
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(send.mock.callCount(), 1);
    const [url, options] = send.mock.calls[0].arguments;
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(JSON.parse(options.body).from, expected, JSON.stringify(configured));
    assert.equal(warn.mock.callCount(), shouldWarn ? 1 : 0);
    if (shouldWarn) {
      assert.match(warn.mock.calls[0].arguments[0], /RESEND_FROM_EMAIL/);
    }
  }
});
