// Run pnpm build first. No live database or external services are used.
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { strict as assert } from "node:assert";
import { execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { before, after, test } from "node:test";
import { chromium } from "playwright";

let server, browser, baseURL;
before(
  async () => {
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"],
      {
        env: { ...process.env, DATABASE_URL: "", NEXT_TELEMETRY_DISABLED: "1" },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    baseURL = await new Promise((resolve, reject) => {
      server.once("exit", () => reject(Error("Build with pnpm build before testing")));
      server.stdout.on("data", (bytes) => {
        const address = bytes.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
        if (address) resolve(address[0]);
      });
    });
    browser = await chromium.launch();
  },
  { timeout: 20000 },
);
after(async () => {
  server?.kill();
  await browser?.close();
});

async function open(t, options = {}) {
  const page = await browser.newPage({ baseURL, colorScheme: "dark", ...options });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  );
  page.setDefaultTimeout(5000);
  return page;
}
function copy(text) {
  assert.doesNotMatch(text, /\bready\b|quantum-safe|—|early-access|early bird|beta/i);
}
test("rendered copy, metadata and sample are present without JS", async (t) => {
  const page = await open(t, { javaScriptEnabled: false });
  for (const route of [
    "/",
    "/pricing",
    "/preview",
    ...["evidence", "impact", "remediation"].map((v) => "/preview?finding=duplicate-refunds&view=" + v),
  ]) {
    const response = await page.goto(route);
    assert.equal(response.status(), 200);
    const text = await page.locator("body").textContent();
    copy(text);
    copy(await page.title());
    for (const meta of await page
      .locator('meta[name=description], meta[property^="og:"], meta[name^="twitter:"]')
      .all())
      copy(await meta.getAttribute("content"));
    if (route.startsWith("/preview")) {
      assert.match(text, /acme\/payments-api/);
      assert.match(await page.locator("meta[name=robots]").getAttribute("content"), /noindex/);
      assert.equal(await page.locator("form").count(), 0);
    } else {
      assert.match(text, /early access/i);
      assert.deepEqual(await page.locator(".plans h3").allTextContents(), ["Free", "Early Access"]);
      assert.match(text, /Early Access becomes Free when pricing launches/);
      assert.ok(await page.locator('meta[property="og:image"]').count());
    }
    if (route === "/") {
      assert.equal(await page.locator("main>section").count(), 10);
      assert.equal(await page.locator("h1").innerText(), "Catch what the diff can't show.");
      for (const selector of ["#hero input", ".hero .ledger", ".hero .btn"])
        assert.ok(await page.locator(selector).isVisible());
      assert.match(text, /\$210\.00/);
    }
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        route + " overflows at " + width,
      );
    }
  }
  copy(await readFile("public/llms.txt", "utf8"));
});
function luminance(hex) {
  assert.match(hex, /^#[a-f\d]{6}$/i);
  return hex
    .slice(1)
    .match(/../g)
    .reduce((sum, v, i) => {
      const c = parseInt(v, 16) / 255;
      return (
        sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
}
test("pre-paint theme, persistence, system changes and five-surface contrast", async (t) => {
  const page = await open(t);
  const first = await page.goto("/");
  const nonce = first.headers()["content-security-policy"].match(/nonce-([^']+)/)[1];
  assert.equal(
    await page
      .locator("head script:not([src])")
      .first()
      .evaluate((el) => el.nonce),
    nonce,
  );
  const select = page.getByLabel("Theme");
  for (const theme of ["light", "dark"]) {
    await select.selectOption(theme);
    await page.waitForFunction((t) => document.documentElement.dataset.theme === t, theme);
    const next = await page.reload();
    assert.ok(!next.headers()["content-security-policy"].includes(nonce));
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
    const colors = await page.evaluate(() =>
      ["base", "panel", "raised", "hover", "selected", "text", "muted", "lime"].map((name) =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--" + name)
          .trim(),
      ),
    );
    for (const bg of colors.slice(0, 5))
      for (const fg of colors.slice(5)) {
        const [a, b] = [bg, fg].map(luminance).sort((a, b) => b - a);
        const ratio = (a + 0.05) / (b + 0.05);
        assert.ok(ratio >= 5.39, theme + " " + bg + " " + fg + " " + ratio);
      }
  }
  await select.selectOption("system");
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
});
test("shared finding, read-only navigation, mobile menu and waitlist feedback", async (t) => {
  const page = await open(t, { viewport: { width: 390, height: 844 } });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("header summary").click();
  await page.keyboard.press("Escape");
  assert.ok(!(await page.locator("header details").evaluate((el) => el.open)));
  await page.route("**/api/waitlist", (route) => route.fulfill({ json: { success: true } }));
  await page.locator("#hero input").fill("participant@example.com");
  await page.locator("#hero button").click();
  await page.locator("#hero.done").waitFor();
  const ledger = await page.locator(".hero .ledger").innerText();
  await page.locator(".hero .tabs").getByText("Impact").click();
  await page
    .locator(".hero .panel")
    .getByText(/excess credit/)
    .waitFor();
  assert.equal(page.url(), baseURL + "/");
  const mutations = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") mutations.push(r.method());
  });
  await page.locator(".hero .bottom").click();
  await page.waitForURL("**/preview?finding=duplicate-refunds&view=impact");
  await page.reload();
  await page.getByText(/excess credit/).waitFor();
  await page.locator(".tabs").getByText("Evidence").click();
  assert.equal(await page.locator(".ledger").innerText(), ledger);
  await page.getByText("Evidence timeline").waitFor();
  await page.locator(".bottom").click();
  await page.locator(".summary").waitFor();
  assert.deepEqual(mutations, []);
});
test("native form validation reaches the API without a database call", async () => {
  const response = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { origin: baseURL },
    body: new URLSearchParams({ email: "invalid" }),
  });
  assert.equal(response.status, 400);
  assert.match(await response.text(), /valid email/);
});
test("native submissions require the site origin", async () => {
  const response = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { origin: "https://example.org" },
    body: new URLSearchParams({ email: "invalid" }),
  });
  assert.equal(response.status, 403);
});

test("social cards render through the TypeScript entry point", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "infiniview-og-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await mkdir(join(cwd, "src/app/(site)/pricing"), { recursive: true });
  await promisify(execFile)(process.execPath, [
    resolve("scripts/render-og.mjs"), "--url", baseURL,
  ], { cwd });
  for (const dir of ["src/app", "src/app/(site)/pricing"]) {
    for (const type of ["opengraph", "twitter"]) {
      const file = join(dir, type + "-image");
      assert.deepEqual(await readFile(join(cwd, file + ".alt.txt")), await readFile(file + ".alt.txt"));
      const { width, height } = await sharp(join(cwd, file + ".jpg")).metadata();
      assert.deepEqual([width, height], [1200, 630]);
    }
  }
});

test("waitlist submits the displayed email after autofill without a change event", async (t) => {
  const page = await open(t);
  await page.goto("/", { waitUntil: "networkidle" });
  const emails = [];
  await page.route("**/api/waitlist", (route) => {
    emails.push(route.request().postDataJSON().email);
    return route.fulfill({ json: { success: true } });
  });
  const input = page.locator("#hero input");
  await input.fill("draft@example.com");
  await input.evaluate((el) => {
    el.value = "chosen@example.com";
  });
  await page.locator("#hero button").click();
  await page.locator("#hero.done").waitFor();
  assert.deepEqual(emails, ["chosen@example.com"]);
});

async function submitPending(page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const fetch = window.fetch;
    window.fetch = (url, options) => {
      if (url !== "/api/waitlist") return fetch(url, options);
      window.waitlistSignal = options.signal;
      return new Promise((resolve, reject) => {
        window.respond = (status) => resolve(Response.json({ success: status === 200 }, { status }));
        options.signal.addEventListener("abort", () => reject(options.signal.reason));
      });
    };
  });
  await page.locator("#hero input").fill("participant@example.com");
  await page.locator("#hero button").click();
}

for (const status of [200, 429]) {
  test(`waitlist response (${status}) only moves focus within the active form`, async (t) => {
    const page = await open(t);
    for (const moved of [false, true]) {
      await submitPending(page);
      if (moved) await page.locator("#join input").focus();
      await page.evaluate((status) => window.respond(status), status);
      await page.locator(status === 200 ? "#hero.done" : "#hero-msg").filter({
        hasText: status === 200 ? /on the list/ : /Too many attempts/,
      }).waitFor();
      // Allow the post-render focus work to run before checking the active element.
      await page.evaluate(() =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        moved ? "join-email" : status === 200 ? "hero" : "hero-email",
      );
    }
  });
}

test("leaving the waitlist cancels the pending request", async (t) => {
  const page = await open(t);
  await submitPending(page);
  await page.locator(".hero .textlink").click();
  await page.locator(".workspace .summary").waitFor();
  await page.waitForFunction(() => window.waitlistSignal.aborted);
  assert.equal(await page.evaluate(() => window.waitlistSignal.aborted), true);
});

test("waitlist identifies the media type separately from parameters", async () => {
  const native = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { origin: baseURL, "Content-Type": "Application/X-WWW-Form-Urlencoded ; charset=UTF-8" },
    body: "email=invalid",
  });
  assert.equal(native.status, 400);
  assert.match(native.headers.get("content-type"), /^text\/html/);
  const json = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "Application/JSON; charset=utf-8" },
    body: JSON.stringify({ email: "invalid" }),
  });
  assert.equal(json.status, 400);
  assert.equal((await json.json()).error, "invalid_email");
});

test("waitlist rejects JSON sequences instead of parsing them as a JSON document", async () => {
  const other = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json-seq" },
    body: "{}",
  });
  assert.equal(other.status, 415);
});

test("keyboard users can continue through preview views after activating a link", async (t) => {
  const page = await open(t);
  await page.goto("/preview?finding=duplicate-refunds&view=evidence", { waitUntil: "networkidle" });
  const impact = page.locator(".tabs").getByText("Impact");
  await impact.focus();
  await page.keyboard.press("Enter");
  await page.getByText(/excess credit/).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Remediation");
});

test("mobile navigation stays closed after returning from desktop width", async (t) => {
  const page = await open(t, { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("header summary").click();
  const menu = page.locator("header details nav");
  await menu.waitFor();
  assert.equal(await menu.evaluate((el) => getComputedStyle(el).animationName), "none");
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.locator(".bar > nav").waitFor();
  await page.locator("header details[open]").waitFor({ state: "detached" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("header summary").waitFor();
  assert.equal(await menu.isVisible(), false);
});

test("browser Back dismisses an open mobile menu on the destination page", async (t) => {
  const page = await open(t, { viewport: { width: 390, height: 844 } });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("header .btn").click();
  await page.locator(".workspace .summary").waitFor();
  await page.locator("header summary").click();
  const menu = page.locator("header details nav");
  await menu.waitFor();
  await page.goBack();
  await page.locator("#hero input").waitFor();
  assert.equal(await menu.isVisible(), false);
});
