import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { EMAIL_RE } from "../src/lib/site/email.ts";

test("waitlist requires nonempty parts around dots in unquoted mailbox names", () => {
  const invalid = [".alex@example.com", "alex.@example.com", "alex..smith@example.com"];
  assert.deepEqual(invalid.filter((email) => EMAIL_RE.test(email)), []);
  assert.match("alex.smith+team@example.com", EMAIL_RE);
  assert.match('"alex..smith"@example.com', EMAIL_RE);
});

test("waitlist confirmations use the verified default or a configured Resend sender", async (t) => {
  // Resolve the Next.js alias and simulate a successful insert without a database.
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "@/lib/site/email") {
        return nextResolve(new URL("../src/lib/site/email.ts", import.meta.url).href, context);
      }
      if (specifier === "@neondatabase/serverless") {
        return {
          shortCircuit: true,
          url: "data:text/javascript,export const neon = () => async () => [{}]",
        };
      }
      return nextResolve(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const { POST } = await import("../src/app/api/waitlist/route.ts");
  t.mock.property(process, "env", { ...process.env, DATABASE_URL: "mock", RESEND_API_KEY: "mock" });
  const send = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "mock" }));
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
        body: JSON.stringify({ email: "alex@example.com", consent: true, country: "US" }),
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
