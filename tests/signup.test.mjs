import assert from "node:assert/strict";
import test from "node:test";
import { readSignupAvailability } from "../src/lib/site/signup.ts";

test("only explicit public signup from the app opens early access", async t => {
  t.mock.property(process, "env", { ...process.env, VERCEL: "1", VERCEL_ENV: "production" });
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({ openFreeSignup: true }));
  assert.equal(await readSignupAvailability(), true);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "https://app.infiniview.dev/api/public/signup");
  assert.equal(options.next.revalidate, 60);
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(options.redirect, "error");

  for (const response of [
    Response.json({ openFreeSignup: false }),
    Response.json({ openFreeSignup: "true" }),
    Response.json({ openFreeSignup: true }, { status: 503 }),
    new Response("invalid JSON"),
  ]) {
    request.mock.mockImplementation(async () => response);
    assert.equal(await readSignupAvailability(), false);
  }
  request.mock.mockImplementation(async () => { throw new DOMException("Timeout", "TimeoutError"); });
  assert.equal(await readSignupAvailability(), false);
});

test("local and preview renders keep the waitlist without contacting the app", async t => {
  t.mock.property(process, "env", { ...process.env, VERCEL: "1", VERCEL_ENV: "preview" });
  const request = t.mock.method(globalThis, "fetch", () => assert.fail("unexpected request"));
  assert.equal(await readSignupAvailability(), false);
  delete process.env.VERCEL_ENV;
  assert.equal(await readSignupAvailability(), false);
  delete process.env.VERCEL;
  process.env.VERCEL_ENV = "production";
  assert.equal(await readSignupAvailability(), false);
  assert.equal(request.mock.callCount(), 0);
});
