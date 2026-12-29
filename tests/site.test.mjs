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
        env: { ...process.env, DATABASE_URL: "", RESEND_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1" },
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
test("robots, sitemap and manifest describe the public launch site", async () => {
  const robots = await (await fetch(baseURL + "/robots.txt")).text();
  assert.match(robots, /^User-agent: \*$/im);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Disallow: \/api\/$/m);
  assert.match(robots, /^Sitemap: https:\/\/infiniview\.dev\/sitemap\.xml$/m);

  const sitemap = await (await fetch(baseURL + "/sitemap.xml")).text();
  assert.deepEqual(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]), [
    "https://infiniview.dev/",
    "https://infiniview.dev/pricing",
    "https://infiniview.dev/preview",
  ]);

  const manifest = await (await fetch(baseURL + "/manifest.webmanifest")).json();
  assert.equal(manifest.background_color, "#F7F7F5");
  assert.equal(manifest.theme_color, "#132B19");
});

test("rendered copy, metadata and sample are present without JS", async (t) => {
  const page = await open(t, { javaScriptEnabled: false });
  for (const route of [
    "/",
    "/pricing",
    "/preview",
    ...["evidence", "impact", "remediation"].map(
      (v) => "/preview?finding=duplicate-refunds&view=" + v,
    ),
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
      assert.match(text, /caliber-pay\/checkout-api/);
      const robots = await page.locator("meta[name=robots]").getAttribute("content");
      assert.match(robots, route === "/preview" ? /^index, follow$/ : /noindex/);
      assert.equal(
        await page.locator("link[rel=canonical]").getAttribute("href"),
        "https://infiniview.dev/preview",
      );
      assert.equal(await page.locator("form").count(), 0);
    } else if (route === "/pricing") {
      assert.match(text, /early access/i);
      assert.deepEqual(await page.locator(".plans h3").allTextContents(), ["Free", "Early Access"]);
      assert.match(text, /Early Access becomes Free when pricing launches/);
      assert.ok(await page.locator('meta[property="og:image"]').count());
    }
    if (route === "/") {
      assert.equal(await page.locator("main>section").count(), 6);
      assert.equal(await page.locator("h1").innerText(), "See the bug happen.");
      assert.doesNotMatch(text, /daytona|neon|inngest|vercel|cloudflare/i);
      for (const selector of ["#join input", ".viewer", ".evidence", ".inventory"])
        assert.ok(await page.locator(selector).isVisible());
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
        sum +
        [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
}
test("pre-paint theme, persistence, system changes and five-surface contrast", async (t) => {
  const page = await open(t);
  const first = await page.goto("/pricing");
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
  await promisify(execFile)(
    process.execPath,
    [resolve("scripts/render-og.mjs"), "--url", baseURL],
    { cwd },
  );
  for (const dir of ["src/app", "src/app/(site)/pricing"]) {
    for (const type of ["opengraph", "twitter"]) {
      const file = join(dir, type + "-image");
      assert.deepEqual(
        await readFile(join(cwd, file + ".alt.txt")),
        await readFile(file + ".alt.txt"),
      );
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
  const input = page.locator("#join input");
  await input.fill("draft@example.com");
  await input.evaluate((el) => {
    el.value = "chosen@example.com";
  });
  await page.locator("#join button").click();
  await page.locator("#join.done").waitFor();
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
        window.respond = (status) =>
          resolve(Response.json({ success: status === 200 }, { status }));
        options.signal.addEventListener("abort", () => reject(options.signal.reason));
      });
    };
  });
  await page.locator("#join input").fill("participant@example.com");
  await page.locator("#join button").click();
}

for (const status of [200, 429]) {
  test(`waitlist response (${status}) only moves focus within the active form`, async (t) => {
    const page = await open(t);
    for (const moved of [false, true]) {
      await submitPending(page);
      if (moved)
        await page.locator("#main").evaluate((el) => {
          el.tabIndex = -1;
          el.focus();
        });
      await page.evaluate((status) => window.respond(status), status);
      await page
        .locator(status === 200 ? "#join.done" : "#join-msg")
        .filter({
          hasText: status === 200 ? /on the list/ : /Too many attempts/,
        })
        .waitFor();
      // Allow the post-render focus work to run before checking the active element.
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        moved ? "main" : status === 200 ? "join" : "join-email",
      );
    }
  });
}

test("leaving the waitlist cancels the pending request", async (t) => {
  const page = await open(t);
  await submitPending(page);
  await page.locator(".actions a[href='/preview']").click();
  await page.locator(".workspace .summary").waitFor();
  await page.waitForFunction(() => window.waitlistSignal.aborted);
  assert.equal(await page.evaluate(() => window.waitlistSignal.aborted), true);
});

test("waitlist identifies the media type separately from parameters", async () => {
  const native = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: {
      origin: baseURL,
      "Content-Type": "Application/X-WWW-Form-Urlencoded ; charset=UTF-8",
    },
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

for (const { name, width, height, sliceHeight, offsets } of [
  { name: "desktop", width: 1440, height: 4708, sliceHeight: 1240, offsets: [0, 1160, 2320, 3468] },
  { name: "mobile", width: 390, height: 6112, sliceHeight: 1588, offsets: [0, 1508, 3016, 4524] },
]) {
  test(`Skylight artboard at ${width}px`, async (t) => {
    const page = await open(t, {
      viewport: { width, height: width === 390 ? 844 : 1000 },
      reducedMotion: "reduce",
    });
    await page.addInitScript(() => {
      window.shifts = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.shifts += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => window.shifts), 0);
    assert.equal(await page.locator("main").evaluate((el) => el.offsetHeight), height);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(
      await page
        .locator(".art")
        .first()
        .evaluate((el) => getComputedStyle(el, "::before").animationName),
      "none",
    );
    if (width === 390) {
      assert.deepEqual(
        await page
          .locator(".days span:visible")
          .allInnerTexts()
          .then((days) => days.map((day) => day.replace(/\s+/g, " "))),
        ["UTC", "Tue 15", "Wed 16"],
      );
      assert.deepEqual(
        await page
          .locator("#join input, #join button")
          .evaluateAll((els) => els.map((el) => el.offsetWidth)),
        [350, 350],
      );
    }
    const output = process.env.SKYLIGHT_SCREENSHOTS;
    if (!output) return;
    await mkdir(output, { recursive: true });
    const full = await page.screenshot({
      path: join(output, `${name}-${width}-full.png`),
      fullPage: true,
    });

    for (const [i, top] of offsets.entries()) {
      await sharp(full)
        .extract({ left: 0, top, width, height: sliceHeight })
        .png()
        .toFile(join(output, `${name}-slice-${i + 1}.png`));
    }
  });
}

test("mobile menu closes on Escape, resize and navigation", async (t) => {
  const page = await open(t, { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  const menu = page.locator("header nav"),
    toggle = page.getByRole("button", { name: "Navigation" });
  await toggle.click();
  await menu.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await menu.isVisible(), false);
  await toggle.click();
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.locator("header nav[data-open=false]").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await menu.isVisible(), false);
  await toggle.click();
  await menu.getByText("Post-quantum").click();
  await page.waitForURL("**/#post-quantum");
  assert.equal(await menu.isVisible(), false);
});

for (const width of [1440, 390]) {
  test(`Replay clock, trace filters and calendar agree at ${width}px`, async (t) => {
    const page = await open(t, { viewport: { width, height: 844 }, hasTouch: width === 390 });
    await page.goto("/", { waitUntil: "networkidle" });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const range = page.getByRole("slider");
    const times = page.locator(".timeline code");
    const meetings = page.getByText("Design sync", { exact: true });
    const bracket = page.getByText("Duplicate ×2");
    assert.equal(await meetings.count(), 2);
    const box = await range.boundingBox();
    await range.click({ position: { x: box.width / 2, y: box.height / 2 } });
    assert.equal(await range.inputValue(), "6");
    assert.deepEqual(await times.allInnerTexts(), ["00:06", "00:12"]);
    await range.press("Home");
    assert.equal(await meetings.count(), 1);
    assert.ok(!(await bracket.isVisible()));
    if (width === 390) await button("Full screen").tap();
    await button("Next event").click();
    assert.equal(await range.inputValue(), "3");
    assert.equal(await times.first().innerText(), "00:03");
    await page
      .locator(".moving-slot")
      .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await page.waitForFunction(
      () =>
        document.querySelector(".sync").getBoundingClientRect().left >
        document.querySelector(".lanes>div:nth-child(4)").getBoundingClientRect().left,
    );
    await button("Network").click();
    await page.getByText("PATCH /events/42").click();
    assert.equal(await range.inputValue(), "5");
    assert.equal(await meetings.count(), 2);
    await button("Terminal").click();
    assert.equal(await page.getByText("PATCH /events/42").count(), 0);
    await page.getByText("Expected 1 meeting, found 2").click();
    await bracket.waitFor();
    await button("All events").click();
    await button("Unmute").click();
    await button("Mute").click();
    await button("Previous event").click();
    assert.equal(await range.inputValue(), "5");
    for (const speed of ["1.5×", "2×", "1×"]) {
      await button("Playback speed").click();
      assert.equal(await button("Playback speed").innerText(), speed);
    }
    if (width === 1440) await button("Full screen").first().click();
    await button("Exit full screen").first().click();
    await button("Play").click();
    await page.waitForFunction(
      () => document.querySelector(".timeline b").textContent === "00:06",
    );
    await button("Pause").click();
    await range.press("End");
    assert.equal(await range.inputValue(), "12");
    await button("Play").click();
    await button("Pause").click();
    assert.ok(Number(await range.inputValue()) < 3);
  });

  test(`Shared context, findings, inventory and signup at ${width}px`, async (t) => {
    const page = await open(t, {
      viewport: { width, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.goto("/", { waitUntil: "networkidle" });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const rows = page.locator(".agents button");
    for (const row of await rows.all()) {
      await row.click();
      assert.equal(await row.getAttribute("aria-pressed"), "true");
      await row.locator(".handoff").waitFor();
    }
    const findings = page.locator(".finding-toggle");
    for (const [i, request] of [
      "GET /api/drafts/drf_94a2",
      "POST /api/cart/coupon",
      "GET /api/profile/cover",
    ].entries()) {
      const row = findings.nth(i);
      if (i) await row.click();
      assert.equal(await row.getAttribute("aria-expanded"), "true");
      assert.equal(await page.locator(".delta").count(), 2);
      const bodies = await page.locator(".delta div + div code:visible").allInnerTexts();
      assert.equal(bodies.length, 2);
      assert.notDeepEqual(JSON.parse(bodies[0]), JSON.parse(bodies[1]));
      await button("Copy request").click();
      await page.getByText("Copied", { exact: true }).waitFor();
      assert.ok(
        (await page.evaluate(() => navigator.clipboard.readText())).startsWith(
          request + " HTTP/1.1",
        ),
      );
      await row.click();
      await page.locator(".delta").first().waitFor({ state: "detached" });
    }
    assert.equal(await page.locator(".strands:visible").count(), 2);
    if (width === 1440) {
      await button("List").click();
      assert.equal(await page.locator(".strands:visible").count(), 0);
      assert.equal(await page.locator(".algorithm a").count(), 4);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      await button("Map").click();
    }
    for (const row of await page.locator(".algorithm button").all()) {
      await row.hover();
      assert.equal(await page.locator(".target[data-active=true]").count(), 1);
    }
    for (const [i, name] of ["X25519", "ECDH P-256", "Ed25519", "ECDSA P-256"].entries()) {
      // The four curves in a bundle share a wide pointer target near their source.
      const svg = page.locator(".strands:visible").nth(Math.floor(i / 2));
      await svg.hover({
        position: width === 390 ? { x: 54, y: i % 2 ? 90 : 31 } : { x: 35, y: i % 2 ? 119 : 41 },
      });
      await page
        .locator('.algorithm button[data-active="true"]')
        .filter({ hasText: name })
        .waitFor();
    }
    await button("Export CBOM").click();
    const dialog = page.getByRole("dialog");
    const preview = await dialog.locator("pre").textContent();
    const download = page.waitForEvent("download");
    await dialog.getByText("Download cbom.json").click();
    const file = await download;
    assert.equal(file.suggestedFilename(), "cbom.json");
    assert.equal(await readFile(await file.path(), "utf8"), preview);
    const bom = JSON.parse(preview);
    assert.equal(bom.specVersion, "1.7");
    assert.deepEqual(
      bom.components.map((x) => x.name),
      ["X25519", "ECDH P-256", "Ed25519", "ECDSA P-256"],
    );
    await page.keyboard.press("Escape");
    for (const row of await page.locator(".faq button").all()) {
      const wasOpen = (await row.getAttribute("aria-expanded")) === "true";
      await row.click();
      await page
        .locator(".faq button[aria-expanded=false] + div p")
        .first()
        .waitFor({ state: "detached" });
      assert.equal(await row.getAttribute("aria-expanded"), String(!wasOpen));
      assert.equal(await page.locator(".faq p").count(), wasOpen ? 0 : 1);
    }
    const field = page.getByLabel("Work email");
    await field.fill("invalid");
    await field.press("Enter");
    await page.getByText("Enter a valid email address.").waitFor();
    await field.fill("preview@example.com");
    const response = page.waitForResponse("**/api/waitlist");
    await button("Get early access").click();
    assert.deepEqual(await (await response).json(), { success: true, preview: true });
    await page.getByText(/You’re on the list/).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  });
}
