import { createHash } from "node:crypto";
// Run pnpm build first. No live database or external services are used.
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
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
    "https://infiniview.dev/privacy",
    "https://infiniview.dev/terms",
  ]);

  const manifest = await (await fetch(baseURL + "/manifest.webmanifest")).json();
  assert.equal(manifest.background_color, "#fcfdfb");
  assert.equal(manifest.theme_color, "#fcfdfb");
});

test("rendered copy, metadata and sample are present without JS", async (t) => {
  const page = await open(t, { javaScriptEnabled: false });
  for (const route of [
    "/",
    "/pricing",
    "/preview",
    ...["evidence", "impact", "remediation"].map(
      (v) => "/preview?view=" + v,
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
    assert.equal(await page.locator("footer").count(), 1);
    if (route.startsWith("/preview")) {
      assert.equal(await page.getByText("Sample data", { exact: true }).count(), 1);
      assert.equal(await page.locator(".viewer, video").count(), 0);
      if (route === "/preview") {
        assert.match(text, /Let people drag meetings/);
        for (const topic of ["Load availability in parallel", "Share a calendar by link", "Sign calendar invitations"])
          assert.ok(text.includes(topic));
      } else {
        assert.match(text, /Moving a meeting leaves a duplicate/);
        assert.match(text, /PATCH .*events.*42/);
      }
      assert.doesNotMatch(text, /Skipped|refund|billing app/i);
      assert.doesNotMatch(text, /Reviews \/|caliber-pay/);
      const robots = await page.locator("meta[name=robots]").getAttribute("content");
      assert.match(robots, route === "/preview" ? /^index, follow$/ : /noindex/);
      assert.equal(
        await page.locator("link[rel=canonical]").getAttribute("href"),
        "https://infiniview.dev/preview",
      );
      assert.equal(await page.locator("form").count(), 0);
    } else if (route === "/pricing") {
      assert.match(text, /early access/i);
      assert.deepEqual(await page.locator(".plans h3").allTextContents(), ["Early Access", "Free"]);
      assert.match(text, /account moves to the Free plan when pricing launches/);
      assert.ok(await page.locator('meta[property="og:image"]').count());
    }
    if (route === "/") {
      assert.equal(await page.locator("main>section").count(), 6);
      assert.equal(await page.locator("h1").innerText(), "See the bug happen");
      assert.equal(
        (await page.locator(".sunrise > p").textContent()).trim(),
        "Infiniview can run your web app in a sandbox on eligible pull requests. " +
          "Code review, security and stress-test agents share what they find as they go.",
      );
      assert.match(await page.locator('meta[name="description"]').getAttribute("content"), /in a sandbox on eligible pull requests/);
      assert.doesNotMatch(text, /daytona|neon|inngest|vercel|cloudflare/i);
      for (const selector of ["#join input[type=email]", ".viewer", ".evidence:visible", ".inventory"])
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
test("Skylight stays light across system preferences and preserves five-surface contrast", async (t) => {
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
  await page.evaluate(() => localStorage.setItem("infiniview-theme", "dark"));
  for (const theme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: theme });
    for (const path of ["/pricing", "/preview"]) {
      const next = await page.goto(path);
      assert.ok(!next.headers()["content-security-policy"].includes(nonce));
      assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
      assert.equal(await page.locator(path === "/preview" ? ".iv-demo" : "html").evaluate(el => getComputedStyle(el).colorScheme),
        "light");
      assert.equal(await page.getByLabel("Theme").count(), 0);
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
  }
});

test("pricing uses the landing page email icons and rounded focus ring", async (t) => {
  const page = await open(t);
  async function focusedForm(path) {
    await page.goto(path, { waitUntil: "networkidle" });
    await page.locator("#join input[type=email]").click();
    return page.locator("#join .waitlist").evaluate((form) => {
      const style = getComputedStyle(form);
      return {
        outline: style.outline,
        radius: style.borderRadius,
        inner: getComputedStyle(form.querySelector("input")).outlineStyle,
        icons: Array.from(form.querySelectorAll("svg"), (icon) => icon.innerHTML),
      };
    });
  }
  const landing = await focusedForm("/");
  assert.equal(landing.outline, "2px solid rgb(25, 126, 112)");
  assert.equal(landing.radius, "17px");
  assert.equal(landing.inner, "none");
  assert.equal(landing.icons.length, 2);
  assert.deepEqual(await focusedForm("/pricing"), landing);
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
test("an unconfigured waitlist reports unsaved email for JSON and native forms", async () => {
  const response = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", origin: baseURL },
    body: JSON.stringify({ email: "preview@example.com", consent: true, country: "US" }),
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { success: false, error: "waitlist_unavailable" });
  const native = await fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { origin: baseURL },
    body: new URLSearchParams({ email: "preview@example.com", usConsent: "US" }),
  });
  assert.equal(native.status, 503);
  const html = await native.text();
  assert.ok(html.includes('href="/home#waitlist"'));
  assert.match(html, /<footer>.*href="\/terms".*href="\/privacy"/);
  assert.match(html, /Your email was not saved\. The waitlist is unavailable\./);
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
  await promisify(execFile)(
    process.execPath,
    [resolve("scripts/render-og.mjs"), "--url", baseURL],
    { cwd },
  );
  for (const name of ["home", "pricing", "preview", "terms", "privacy", "404"]) {
    const file = `public/share/${name}.jpg`;
    const { width, height } = await sharp(join(cwd, file)).metadata();
    assert.deepEqual([width, height], [1200, 630]);
    const rendered = await readFile(join(cwd, file));
    assert.ok(rendered.equals(await readFile(file)), `Stale ${file}. Run pnpm og to regenerate the cards.`);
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
  const input = page.locator("#join input[type=email]");
  await page.locator("#join input[name=usConsent]").check();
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
    window.submissions = 0;
    window.fetch = (url, options) => {
      if (url !== "/api/waitlist") return fetch(url, options);
      window.submissions++;
      window.waitlistSignal = options.signal;
      return new Promise((resolve, reject) => {
        window.respond = (status) =>
          resolve(Response.json({ success: status === 200 }, { status }));
        options.signal.addEventListener("abort", () => reject(options.signal.reason));
      });
    };
  });
  const input = page.locator("#join input[type=email]");
  const submit = page.locator("#join button");
  await page.locator("#join input[name=usConsent]").check();
  await input.fill("participant.with.a.long.address@example.com");
  const idle = await submit.boundingBox();
  await submit.click();
  assert.equal(await submit.innerText(), "Joining…");
  const busy = await submit.boundingBox();
  assert.equal(busy.width, idle.width);
  const pendingWidth = (await input.boundingBox()).width;
  // A physical second press still arrives on an aria-disabled button.
  await page.mouse.click(busy.x + busy.width / 2, busy.y + busy.height / 2);
  assert.equal(await page.evaluate(() => window.submissions), 1);
  return pendingWidth;
}

for (const status of [200, 429]) {
  test(`waitlist response (${status}) only moves focus within the active form`, async (t) => {
    const page = await open(t);
    for (const moved of [false, true]) {
      const pendingWidth = await submitPending(page);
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
      if (status === 429)
        assert.equal((await page.locator("#join input[type=email]").boundingBox()).width, pendingWidth);
    }
  });
}

test("desktop waitlist focus ring distinguishes invalid email from service errors", async (t) => {
  const page = await open(t, { viewport: { width: 1440, height: 900 } });
  await page.goto("/", { waitUntil: "networkidle" });
  const field = page.locator("#join-email");
  const ring = () => page.locator("#join .waitlist").evaluate((el) => getComputedStyle(el).outlineColor);
  await field.fill("invalid");
  await field.press("Enter");
  await page.locator('#join-email[aria-invalid="true"]:focus').waitFor();
  assert.equal(await ring(), "rgb(163, 61, 40)");

  await page.locator("#join input[name=usConsent]").check();
  for (const [status, error, message] of [
    [400, "invalid_email", "Enter a valid email address."],
    [403, "us_location_required", "We couldn’t verify a US connection."],
    [503, "waitlist_unavailable", "Your email was not saved. The waitlist is unavailable."],
    [500, "server_error", "We couldn’t confirm your signup. Try again."],
    [429, "rate_limited", "Too many attempts."],
  ]) {
    await field.fill(`test${status}@example.com`);
    assert.equal(await ring(), "rgb(25, 126, 112)");
    await page.evaluate(({ status, error }) => {
      const fetch = window.fetch;
      window.fetch = async (url, options) => {
        if (url !== "/api/waitlist") return fetch(url, options);
        window.fetch = fetch;
        return Response.json({ success: false, error }, { status });
      };
    }, { status, error });
    await page.locator("#join button").click();
    await page.locator('#join-msg[aria-live="polite"]').filter({ hasText: message }).waitFor();
    assert.equal(await field.getAttribute("aria-describedby"), "join-msg");
    await page.locator("#join-email:focus").waitFor();
    assert.equal(await ring(), status === 400 ? "rgb(163, 61, 40)" : "rgb(25, 126, 112)");
  }
});

test("leaving the waitlist cancels the pending request", async (t) => {
  const page = await open(t);
  await submitPending(page);
  await page.locator(".actions a[href='/preview']").click();
  await page.locator(".iv-demo .review-list").waitFor();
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

for (const [width, anchor] of [[390, "#how-it-works"], [1440, "#waitlist"]]) {
  test(`Back and Forward restore the landing page and sample review from ${anchor}`, async (t) => {
    const page = await open(t, { viewport: { width, height: 844 } });
    await page.goto("/", { waitUntil: "networkidle" });
    const sample = page.locator('.actions a[href="/preview"]');
    if (width === 390) {
      await page.getByRole("button", { name: "Navigation" }).click();
      await page.getByRole("link", { name: "How it works" }).click();
      await sample.click();
    } else {
      await page.locator(".actions .primary").press("Enter");
      await sample.press("Enter");
    }
    const review = page.getByRole("heading", { name: "Reviews", exact: true });
    await review.waitFor();
    assert.equal(page.url(), baseURL + "/preview");

    await page.goBack();
    assert.equal(page.url(), baseURL + "/" + anchor);
    await page.getByRole("heading", { name: "See the bug happen" }).waitFor();
    assert.equal(await review.isVisible(), false);

    await page.goForward();
    assert.equal(page.url(), baseURL + "/preview");
    await review.waitFor();
  });
}

test("keyboard navigation, suppression, history and reset stay local to the preview", async (t) => {
  const page = await open(t);
  await page.goto("/preview", { waitUntil: "networkidle" });
  const review = page.getByRole("link", { name: /Open review Let people drag/ });
  const finding = page.getByRole("link", { name: /Open finding Moving/ });
  await review.press("Enter");
  await finding.press("Enter");
  await page.getByRole("tab", { name: "Evidence" }).press("End");
  await page.getByRole("heading", { name: "Suggested fix" }).waitFor();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator(":focus").innerText(), "Code");
  const suppress = page.getByRole("button", { name: "Suppress for this repo" });
  const undo = page.getByRole("button", { name: "Remove suppression" });
  await suppress.press("Enter");
  await undo.waitFor();
  await page.goBack();
  await finding.getByText("Suppressed").waitFor();
  assert.ok(await finding.evaluate(el => document.activeElement === el));
  await page.goForward();
  await undo.press("Enter");
  await suppress.press("Enter");
  await page.getByRole("button", { name: "Reset demo" }).press("Enter");
  await review.press("Enter");
  await finding.press("Enter");
  await suppress.waitFor();
  await page.keyboard.press("Escape");
  await finding.waitFor();
  await page.keyboard.press("Escape");
  await review.waitFor();
});

for (const { name, width, height, sliceHeight, offsets } of [
  { name: "desktop", width: 1440, height: 4127, sliceHeight: 1240, offsets: [0, 962, 1925, 2887] },
  { name: "mobile", width: 390, height: 5737, sliceHeight: 1588, offsets: [0, 1383, 2766, 4149] },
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
    // Give the fallback fonts a real first paint before allowing the swap.
    await page.route(/\.woff2$/, async (route) => {
      await delay(300);
      await route.continue();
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
    await page.mouse.move(width / 3, 200);
    assert.deepEqual(
      await page.locator(".sunrise .art span").evaluateAll((layers) =>
        layers.map((layer) => [
          getComputedStyle(layer).transform,
          getComputedStyle(layer, "::before").animationName,
        ]),
      ),
      Array.from({ length: 3 }, () => ["none", "none"]),
    );
    assert.equal(
      await page.locator(".sunrise").evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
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
          .locator("#join input[type=email], #join button")
          .evaluateAll((els) => els.map((el) => el.offsetWidth)),
        [350, 350],
      );
    }
    const output = process.env.SKYLIGHT_SCREENSHOTS;
    if (output) await mkdir(output, { recursive: true });
    const full = await page.screenshot({
      path: output ? join(output, `${name}-${width}-full.png`) : undefined,
      fullPage: true,
    });
    // The mobile wave overlay and desktop glows should disappear into
    // the page without a horizontal line at either margin.
    const rgb = await sharp(full).removeAlpha().raw().toBuffer();
    const bands = width === 390 ? [493, 618] : [3037, 3551, 3585];
    for (const y of bands) {
      for (const x of [8, width - 9]) {
        for (let row = y - 12; row <= y + 12; row++) {
          for (let channel = 0; channel < 3; channel++) {
            const pixel = (row * width + x) * 3 + channel;
            assert.ok(Math.abs(rgb[pixel] - rgb[pixel - width * 3]) <= 3, `seam at ${x},${row}`);
          }
        }
      }
    }
    if (!output) return;

    for (const [i, top] of offsets.entries()) {
      await sharp(full)
        .extract({ left: 0, top, width, height: sliceHeight })
        .png()
        .toFile(join(output, `${name}-slice-${i + 1}.png`));
    }
  });
}

for (const width of [390, 901, 1440]) {
  test(`Sign in is available in navigation and footer at ${width}px`, async t => {
    const page = await open(t, { viewport: { width, height: 800 }, reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });
    if (width === 390) await page.locator(".menu button").click();
    for (const area of ["header nav", "footer"]) {
      const link = page.locator(area).getByRole("link", { name: "Sign in" });
      assert.ok(await link.isVisible());
      assert.equal(await link.getAttribute("href"), "https://app.infiniview.dev");
    }
    if (width !== 390) {
      await page.evaluate(() => scrollTo(0, 30));
      const floating = page.locator("header[data-floating]").getByRole("link", { name: "Sign in" });
      await floating.click({ trial: true });
      assert.equal(await floating.getAttribute("href"), "https://app.infiniview.dev");
    }
  });
}

test("inventory resets to the map only when crossing its breakpoint", async (t) => {
  const page = await open(t, { viewport: { width: 1024, height: 900 }, reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  const list = page.getByRole("button", { name: "List", exact: true });
  await list.click();
  await page.setViewportSize({ width: 900, height: 900 });
  assert.equal(await list.getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 390, height: 900 });
  await page.locator(".inventory .map[data-list=false]").waitFor();
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.locator(".toolbar .inventory-controls").waitFor();
  assert.equal(await list.getAttribute("aria-pressed"), "false");
});

test("mobile menu dismisses on outside tap, Escape, resize and navigation", async (t) => {
  const page = await open(t, {
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  await page.goto("/", { waitUntil: "networkidle" });
  const menu = page.locator("header nav"),
    toggle = page.getByRole("button", { name: "Navigation" });
  const header = page.locator(".marketing-nav");
  const top = (await header.boundingBox()).y;
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(".skip:focus").count(), 1);
  assert.equal((await header.boundingBox()).y, top);
  await page.locator(".access").focus();
  await page.keyboard.press("Tab");
  assert.ok(await toggle.evaluate((el) => el === document.activeElement));
  await toggle.tap();
  await page.touchscreen.tap(18, 245);
  assert.equal(await menu.isVisible(), false);
  await toggle.click();
  await menu.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await menu.isVisible(), false);
  assert.ok(await toggle.evaluate((el) => el === document.activeElement));
  await toggle.click();
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.locator("header nav[data-open=false]").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await menu.isVisible(), false);
  await toggle.click();
  await menu.getByText("Post-quantum").click();
  await page.waitForURL("**/#post-quantum");
  assert.equal(await menu.isVisible(), false);
  await page.goBack();
  await page.locator(".menu button:focus").waitFor();
  await page.locator(".access").press("Enter");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator("#join-email:focus").count(), 1);
  await page.goBack();
  await page.locator(".access:focus").waitFor();
  await page.goForward();
  // Same-document navigation resolves before the hashchange focus handler.
  await page.locator("#waitlist:focus").waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.locator("#join-email:focus").count(), 1);
});

test("a blocked replay output can be retried and a late connection respects Mute", async (t) => {
  const page = await open(t);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    AudioContext.prototype.setSinkId = function () {
      window.output = Promise.withResolvers();
      return window.output.promise;
    };
  });
  const unmute = page.getByRole("button", { name: "Unmute", exact: true });
  const mute = page.getByRole("button", { name: "Mute", exact: true });
  await unmute.click();
  assert.ok(await mute.isVisible());
  await page.evaluate(() => window.output.reject(new DOMException("Blocked", "NotAllowedError")));
  await unmute.waitFor();
  await unmute.click();
  await mute.click();
  await page.evaluate(() => window.output.resolve());
  await page.getByRole("button", { name: "Network", exact: true }).click();
  assert.ok(await unmute.isVisible());
});

async function switchRow(row) {
  await row.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await row.boundingBox();
  await row.click();
  const after = await row.boundingBox();
  assert.ok(Math.abs(after.y - before.y) < 1, "the activated heading moved under the pointer");
}

test("replay respects visibility, reduced motion and manual playback choices", async (t) => {
  const page = await open(t, { reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  const range = page.getByRole("slider");
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  await page.waitForTimeout(1400);
  assert.equal(await range.inputValue(), "8");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await pause.waitFor();
  await page.waitForFunction(() => document.querySelector("input[type=range]").valueAsNumber > 0);
  await page.locator("#waitlist").scrollIntoViewIfNeeded();
  await pause.waitFor({ state: "hidden" });
  const offscreen = await range.inputValue();
  await page.waitForTimeout(300);
  assert.equal(await range.inputValue(), offscreen);
  await range.scrollIntoViewIfNeeded();
  await pause.click();
  const paused = await range.inputValue();
  await page.locator("#waitlist").scrollIntoViewIfNeeded();
  await range.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  assert.equal(await range.inputValue(), paused);
  await page.reload({ waitUntil: "networkidle" });
  await pause.waitFor();
  await range.press("Home");
  await page.waitForTimeout(350);
  assert.equal(await range.inputValue(), "0");
  assert.equal(await pause.count(), 0);
});

test("automatic replay waits for most of the frame, reveals the result and loops", async (t) => {
  const page = await open(t, { viewport: { width: 1440, height: 590 } });
  await page.goto("/", { waitUntil: "networkidle" });
  const slider = page.getByRole("slider");
  assert.equal(await slider.inputValue(), "0");
  await page.locator(".viewer").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
  const speed = page.getByRole("button", { name: "Playback speed" });
  await speed.dblclick();
  await page.getByText("Bug reproduced").waitFor({ timeout: 7000 });
  assert.ok(Number(await slider.inputValue()) >= 8);
  await page.waitForFunction(() => document.querySelector(".timeline b").textContent === "00:12");
  await page.getByText("Running check").waitFor();
  assert.ok(Number(await slider.inputValue()) < 2);
});

test("one webhook reaches both credits at the end of the handoff", async (t) => {
  const page = await open(t);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".agents").scrollIntoViewIfNeeded();
  for (let step = 1; step <= 4; step++) {
    await page.locator(`.agent-flow button:nth-of-type(${step})[aria-pressed="true"]`).waitFor();
  }
  const receipt = page.locator('.agents[data-complete="true"] .credits:visible');
  await receipt.waitFor();
  assert.deepEqual(await receipt.locator("code").allInnerTexts(), ["evt_8f24", "+$50.00", "+$50.00"]);
  for (const row of await page.locator(".agent-flow button").all()) {
    await row.hover();
    assert.ok(await receipt.isVisible());
  }
  await page.locator(".agent-flow button").nth(1).click();
  assert.equal(await page.locator(".credits:visible").count(), 0);
  assert.match(await page.locator(".handoff:visible").innerText(), /Replayed evt_8f24/);
  const verifier = page.locator(".agent-output").getByText("signing/artifact.go:91");
  assert.equal(await verifier.isVisible(), false);
  assert.equal(await page.locator(".inventory").getByText("signing/artifact.go:91").count(), 1);
  await page.locator(".rerun").click();
  assert.equal(await page.locator('.agent-flow [aria-pressed="true"] b').innerText(), "Code review");
  await page.locator(".agent-flow button").first().focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(".agent-flow button:focus").getAttribute("aria-pressed"), "true");
});

test("explicit pipeline replay completes despite pointer movement inside the panel", async (t) => {
  const page = await open(t);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".agents").scrollIntoViewIfNeeded();
  const replay = page.getByRole("button", { name: "Replay pipeline" });
  await replay.click();
  const { x, y, width, height } = await replay.boundingBox();
  await page.mouse.move(x + width / 2 + 2, y + height / 2);
  await page.locator(".agent-flow button").last().hover();
  const active = page.locator('.agent-flow [aria-pressed="true"] b');
  assert.equal(await active.innerText(), "Code review");
  await active.filter({ hasText: "Security simulation" }).waitFor();
  await page.locator(".agent-flow button").first().hover();
  await page.locator('.agents[data-complete="true"] .credits:visible').waitFor({ timeout: 6000 });
  assert.equal(await active.count(), 0);
});

test("agents cycle until hovered or selected and honor reduced motion", async (t) => {
  const page = await open(t);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".agents").scrollIntoViewIfNeeded();
  const active = page.locator('.agent-flow [aria-pressed="true"] b');
  await page.locator('.agent-flow button:nth-of-type(2)[aria-pressed="true"]').waitFor();
  await page.locator(".branch").hover();
  await page.waitForTimeout(3000);
  assert.equal(await active.innerText(), "Security simulation");
  await page.locator(".agent-flow button").nth(2).hover();
  assert.equal(await active.innerText(), "Stress & load test");
  await page.locator(".agent-flow button").last().click();
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await page.waitForTimeout(3000);
  assert.equal(await active.innerText(), "Post-quantum");
  await page.locator(".agents").scrollIntoViewIfNeeded();
  await page.locator('.agents[data-complete="true"] .credits:visible').waitFor();
  assert.equal(await active.count(), 0);
  await page.locator('.agent-flow button:first-of-type[aria-pressed="true"]').waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".agents").scrollIntoViewIfNeeded();
  await page.waitForTimeout(3000);
  assert.equal(await active.count(), 0);
  const credits = page.locator(".credits:visible code");
  assert.deepEqual(await credits.allInnerTexts(), ["evt_8f24", "+$50.00", "+$50.00"]);
  await page.getByRole("button", { name: "Reset pipeline" }).click();
  assert.equal(await active.innerText(), "Code review");
  await page.getByRole("button", { name: "Show pipeline result" }).click();
  assert.equal(await credits.count(), 3);
});

test("inline answers keep every preceding question fixed, including at the page end", async (t) => {
  const page = await open(t);
  for (const path of ["/", "/pricing"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const width of [390, 768, 1440, 1728]) {
      await page.setViewportSize({ width, height: 844 });
      const rows = page.locator(".faq button");
      for (const [i, row] of (await rows.all()).entries()) {
        await row.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        const geometry = () => rows.evaluateAll((els, index) => [
          scrollY,
          ...els.slice(0, index + 1).map((e) => e.getBoundingClientRect().top),
        ], i);
        const before = await geometry();
        await row.click();
        assert.deepEqual(await geometry(), before);
        const open = (await row.getAttribute("aria-expanded")) === "true";
        await row.evaluate((el) => Promise.all(el.nextElementSibling.getAnimations().map((a) => a.finished)));
        assert.deepEqual(await geometry(), before);
        assert.equal(await row.evaluate((el) => !!el.nextElementSibling.offsetHeight), open);
        if (open) {
          const answer = await row.evaluate((el) => el.nextElementSibling.getBoundingClientRect().top);
          const box = await row.boundingBox();
          assert.equal(answer, box.y + box.height);
        }
        await row.dblclick();
        await row.evaluate((el) => Promise.all(el.nextElementSibling.getAnimations().map((a) => a.finished)));
        assert.deepEqual(await geometry(), before);
      }
    }
  }
});

test("filters, agents and findings keep the whole section stationary", async (t) => {
  const page = await open(t);
  await page.goto("/", { waitUntil: "networkidle" });
  for (const width of [390, 768, 1440, 1728]) {
    await page.setViewportSize({ width, height: 844 });
    for (const selector of [".filters", ".agent-flow", ".finding-list"]) {
      const group = page.locator(selector);
      await group.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const geometry = () => group.evaluate((el) => [
        scrollX,
        scrollY,
        el.closest("section").getBoundingClientRect().bottom,
        el.nextElementSibling.getBoundingClientRect().left,
        el.nextElementSibling.getBoundingClientRect().top,
        ...[...el.querySelectorAll("button")].flatMap((row) => {
          const { left, top } = row.getBoundingClientRect();
          return [left, top];
        }),
      ]);
      const before = await geometry();
      for (const row of await group.locator("button").all()) {
        await row.click();
        assert.deepEqual(await geometry(), before);
        await row.dblclick();
        assert.deepEqual(await geometry(), before);
      }
    }
  }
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
    assert.equal(await meetings.count(), 1);
    assert.equal(await button("Full screen").count(), 1);
    assert.equal(await page.locator(".inspector strong").innerText(), "Running check");
    assert.equal(await page.getByText("Meeting appears twice").count(), 0);
    assert.equal(await page.getByText("Expected 1 meeting, found 2").count(), 0);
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
    assert.equal(await page.locator(".moving-slot").evaluate((el) => el.getAnimations().length), 0);
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector(".sync").getBoundingClientRect().left >
          document.querySelector(".lanes>div:nth-child(4)").getBoundingClientRect().left,
      ),
    );
    await button("Network").click();
    const patch = page.locator(".events button").filter({ hasText: "PATCH /events/42" });
    assert.doesNotMatch(await patch.innerText(), /200/);
    await patch.click();
    assert.match(await patch.innerText(), /200/);
    assert.equal(await page.locator(".timeline").getAttribute("data-failed"), "false");
    assert.equal(await range.inputValue(), "5");
    assert.equal(await meetings.count(), 2);
    await button("Next event").click();
    assert.deepEqual(await times.allInnerTexts(), ["00:07", "00:12"]);
    assert.match(await page.locator('.events [aria-current="true"]').innerText(), /week=38/);
    await button("Terminal").click();
    assert.equal(await page.getByText("PATCH /events/42").count(), 0);
    await page.getByText("Check for duplicates").click();
    await page.getByText("Expected 1 meeting, found 2").waitFor();
    await page.getByText("Meeting appears twice").waitFor();
    await bracket.waitFor();
    assert.equal(await page.locator(".timeline").getAttribute("data-failed"), "true");
    await button("Previous event").click();
    assert.equal(await range.inputValue(), "3");
    await button("Next event").click();
    assert.equal(await range.inputValue(), "8");
    await button("All events").click();
    await button("Unmute").click();
    await button("Mute").click();
    await button("Previous event").click();
    assert.equal(await range.inputValue(), "5");
    const rail = await range.boundingBox();
    const speedButton = button("Playback speed");
    for (const speed of ["1.5×", "2×", "1×"]) {
      if (speed === "1.5×") await speedButton.press("Enter");
      else await speedButton.click();
      assert.equal(await speedButton.innerText(), speed);
      assert.ok(
        await speedButton.evaluate((button) => {
          const label = document.createRange();
          label.selectNodeContents(button.querySelector("code"));
          const text = label.getBoundingClientRect();
          const box = button.getBoundingClientRect();
          return text.left >= box.left && text.right <= box.right;
        }),
        "the speed label must fit inside the keyboard focus ring",
      );
      const next = await range.boundingBox();
      assert.deepEqual([next.x, next.width], [rail.x, rail.width]);
    }
    if (width === 1440) await button("Full screen").first().click();
    await button("Exit full screen").first().click();
    await button("Play").click();
    await page.waitForFunction(() => document.querySelector(".timeline b").textContent === "00:06");
    await button("Pause").click();
    await range.press("End");
    assert.equal(await range.inputValue(), "12");
    await button("Play").click();
    assert.equal(await page.locator(".moving-slot").evaluate((el) => el.getAnimations().length), 0);
    await button("Pause").click();
    assert.ok(Number(await range.inputValue()) < 3);
  });

  test(`Expanded replay contains focus and follows the findings link at ${width}px`, async (t) => {
    const page = await open(t, { viewport: { width, height: 844 } });
    await page.goto("/", { waitUntil: "networkidle" });
    // Exercise the modal fallback independently of the browser's Fullscreen API.
    if (width === 390) {
      await page.evaluate(() => {
        Object.defineProperty(document, "fullscreenEnabled", { value: false });
      });
    }
    await page.getByRole("slider").press("End");
    const opener = page.locator(".transport .expand");
    const expanded = page.locator('.viewer[data-expanded="true"]');
    await opener.click();
    await expanded.waitFor();
    if (width === 390) await page.getByRole("dialog", { name: "Browser QA replay" }).waitFor();
    const last = expanded.locator(":is(button, a, input):visible").last();
    await last.focus();
    await page.keyboard.press("Tab");
    assert.equal(await expanded.locator(":focus").count(), 1);
    await page.keyboard.press("Shift+Tab");
    assert.ok(await last.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("Escape");
    await expanded.waitFor({ state: "detached" });
    assert.ok(await opener.evaluate((el) => el === document.activeElement));
    const y = await page.evaluate(() => scrollY);
    await opener.click();
    await expanded.getByRole("link", { name: "Sample findings" }).press("Enter");
    await page.waitForURL("**/#findings");
    await expanded.waitFor({ state: "detached" });
    await page.waitForFunction(() =>
      document.getElementById("findings").getBoundingClientRect().top === document.querySelector("header").offsetHeight);
    assert.equal((await page.locator("#findings").boundingBox()).y, (await page.locator("header").boundingBox()).height);
    await page.keyboard.press("Tab");
    assert.equal(await page.locator("#findings a:focus").count(), 1);
    // A second visit should work even though the fragment hasn't changed.
    await opener.click();
    await expanded.getByRole("link", { name: "Sample findings" }).click();
    await expanded.waitFor({ state: "detached" });
    await page.waitForFunction(() =>
      document.getElementById("findings").getBoundingClientRect().top === document.querySelector("header").offsetHeight);
    assert.equal((await page.locator("#findings").boundingBox()).y, (await page.locator("header").boundingBox()).height);
    await page.goBack();
    await page.waitForFunction((top) => scrollY === top, y);
    assert.equal(await expanded.count(), 0);
    await page.locator(".inspector a:focus").waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(".filters button:first-child:focus").count(), 1);
  });

  test(`Shared context, findings, inventory and signup at ${width}px`, async (t) => {
    const page = await open(t, {
      viewport: { width, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.goto("/", { waitUntil: "networkidle" });
    const button = (name) => page.getByRole("button", { name, exact: true });
    if (width === 1440) {
      const title = await page.locator(".sandbox h2").boundingBox();
      const event = await page.locator(".agent-track code").boundingBox();
      assert.ok(title.x + title.width < event.x, "webhook overlaps the headline");
      const gap = await page.locator(".branch > span").evaluateAll(([branch, preview]) =>
        preview.getBoundingClientRect().left - branch.getBoundingClientRect().right,
      );
      assert.ok(gap >= 16, "branch name runs into the preview address");
    }
    const rows = page.locator(".agent-flow button");
    for (const [index, row] of (await rows.all()).entries()) {
      await switchRow(row);
      assert.equal(await row.getAttribute("aria-pressed"), "true");
      const handoff = page.locator(".handoff:visible");
      await handoff.waitFor();
      assert.equal(
        await handoff.evaluate((el) => el.parentElement.id),
        await row.getAttribute("aria-controls"),
      );
      assert.equal(
        await handoff.evaluate((el) => [...el.parentElement.children].indexOf(el)),
        index,
      );
    }
    const findings = page.locator(".finding-toggle");
    for (const [i, request] of [
      "GET /api/drafts/drf_94a2",
      "POST /api/cart/coupon",
      "GET /api/profile/cover",
    ].entries()) {
      const row = findings.nth(i);
      if (i) await switchRow(row);
      assert.equal(await row.getAttribute("aria-selected"), "true");
      assert.equal(await page.getByRole("tab", { selected: true }).count(), 1);
      assert.match(await page.locator(".finding-intro span:visible").innerText(), [/draft/, /SAVE10/, /cover/][i]);
      if (i === 1) {
        const color = (el) => getComputedStyle(el).color;
        assert.equal(
          await row.getByText("Reproduced").evaluate(color),
          await page.locator(".response:visible").getByText("Reproduced").evaluate(color),
        );
        assert.deepEqual(await page.locator(".delta:visible").evaluateAll((rows) =>
          rows.map((el) => [el.dataset.good, el.querySelector("svg").getAttribute("class").includes("plus")]),
        ), [["false", false], ["true", true]]);
      }
      assert.equal(await page.locator(".evidence:visible").count(), 1);
      const evidence = await page.locator(".evidence:visible").boundingBox();
      const last = await findings.last().boundingBox();
      assert.ok(last.y + last.height <= evidence.y, "evidence overlaps a finding");
      assert.equal(
        await page.locator(".evidence:visible").evaluate((el) => el.parentElement.id),
        await row.getAttribute("aria-controls"),
      );
      assert.equal(await page.locator(".delta:visible").count(), 2);
      const bodies = await page.locator(".delta div + div code:visible").allInnerTexts();
      assert.equal(bodies.length, 2);
      assert.notDeepEqual(JSON.parse(bodies[0]), JSON.parse(bodies[1]));
      if (i === 1) {
        assert.deepEqual(bodies.map((body) => JSON.parse(body).credit), [0, 25]);
        assert.deepEqual(
          await page.locator(".delta:visible > div:first-child span").allInnerTexts(),
          ["Actual", "Expected"],
        );
      }
      const copy = button("Copy request");
      await copy.scrollIntoViewIfNeeded();
      const bounds = await copy.boundingBox();
      if (i === 1) await copy.press("Enter");
      else await copy.click();
      const confirmation = page.getByText("Copied", { exact: true });
      await confirmation.waitFor();
      const label = await confirmation.boundingBox();
      assert.ok(label.x + label.width < bounds.x, "copy status crosses the focus ring");
      assert.deepEqual(await copy.boundingBox(), bounds);
      assert.ok(
        (await page.evaluate(() => navigator.clipboard.readText())).startsWith(
          request + " HTTP/1.1",
        ),
      );
    }
    const lastFinding = findings.last();
    await lastFinding.click();
    assert.equal(await page.locator(".delta:visible").count(), 2);
    assert.equal(await button("Copy request").count(), 1);
    await lastFinding.press(width === 390 ? "ArrowDown" : "ArrowRight");
    assert.equal(await findings.first().getAttribute("aria-selected"), "true");
    await page.keyboard.press("End");
    assert.equal(await page.getByRole("tabpanel").count(), 1);
    // Scrolling up can leave the focused tab below the viewport.
    await page.evaluate(() => scrollBy({ top: -innerHeight, behavior: "instant" }));
    await page.keyboard.press("Enter");
    assert.equal(await lastFinding.getAttribute("aria-selected"), "true");
    assert.ok(
      await lastFinding.evaluate((row) => {
        const { top, bottom } = row.getBoundingClientRect();
        return row === document.activeElement && top >= 0 && bottom <= innerHeight;
      }),
      "keyboard activation left the selected finding offscreen",
    );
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
    const exportButton = button("Export CBOM");
    await exportButton.click();
    const dialog = page.locator('dialog[aria-label="CBOM preview"]');
    const content = dialog.locator("pre");
    const preview = await content.textContent();
    const scroll = await page.evaluate(() => scrollY);
    await page.keyboard.press("Tab");
    assert.ok(await content.evaluate((el) => el === document.activeElement));
    await content.press("End");
    await page.waitForFunction(() => document.querySelector("dialog pre").scrollTop > 0);
    await page.mouse.move(4, 4);
    await page.mouse.wheel(0, 640);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    assert.equal(await page.evaluate(() => scrollY), scroll);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.ok(await exportButton.evaluate((el) => el === document.activeElement));
    await exportButton.click();
    assert.equal(await content.evaluate((el) => el.scrollTop), 0);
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
    if (width === 390) {
      await page.setViewportSize({ width: 768, height: 900 });
      await page.locator(".toolbar .inventory-controls").waitFor();
      assert.equal(await content.textContent(), preview);
    }
    await page.keyboard.press("Escape");
    // The native close event returns focus to the replacement trigger after resize.
    await dialog.waitFor({ state: "detached" });
    assert.ok(await exportButton.evaluate((el) => el === document.activeElement));
    if (width === 390) await page.setViewportSize({ width, height: 900 });
    for (const row of await page.locator(".faq button").all()) {
      const wasOpen = (await row.getAttribute("aria-expanded")) === "true";
      await switchRow(row);
      assert.equal(await row.getAttribute("aria-expanded"), String(!wasOpen));
      const response = page.locator(`[id="${await row.getAttribute("aria-controls")}"]`);
      await response.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      assert.equal(await response.isVisible(), !wasOpen);
      if (!wasOpen) {
        const question = await row.boundingBox();
        assert.equal(await response.getAttribute("id"), await row.getAttribute("aria-controls"));
        const answer = await response.boundingBox();
        assert.ok(question.y + question.height <= answer.y, "the focus ring crosses the answer");
      }
    }
    const field = page.getByLabel("Email", { exact: true });
    assert.equal(await field.getAttribute("placeholder"), "Email");
    await field.fill("invalid");
    await field.press("Enter");
    await page.getByText("Enter a valid email address.").waitFor();
    assert.ok(await field.evaluate((el) => el === document.activeElement));
    await page.route("**/api/waitlist", (route) => route.fulfill({ json: { success: true } }));
    await page.locator("#join input[name=usConsent]").check();
    await field.fill("preview@example.com");
    const request = page.waitForRequest("**/api/waitlist");
    await button("Join the waitlist").click();
    assert.deepEqual((await request).postDataJSON(), { email: "preview@example.com", consent: true, country: "US" });
    await page.getByText(/You’re on the list/).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  });
}

test("autoplay continues inside the mobile fallback dialog and after it closes", async (t) => {
  const page = await open(t, { hasTouch: true });
  await page.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
  });
  const toggle = page.locator(".expand");
  const dialog = page.getByRole("dialog", { name: "Browser QA replay" });
  const time = async () => Number(await page.getByRole("slider").inputValue());
  async function expectProgress() {
    const start = await time();
    await page.waitForFunction(
      (at) => document.querySelector(".scrub input").valueAsNumber >= at + 0.5,
      start,
      { timeout: 2000 },
    );
    assert.equal(await page.locator(".play").getAttribute("aria-label"), "Pause");
  }

  for (const height of [664, 844]) {
    await page.setViewportSize({ width: 390, height });
    await page.goto("/", { waitUntil: "networkidle" });
    await expectProgress();
    await toggle.tap();
    await dialog.waitFor();
    await expectProgress();
    await toggle.tap();
    await dialog.waitFor({ state: "detached" });
    await expectProgress();
  }
});

test("short phones reveal the duplicate without scrolling once the calendar is visible", async (t) => {
  const page = await open(t, { viewport: { width: 390, height: 500 } });
  await page.goto("/", { waitUntil: "networkidle" });
  const slider = page.getByRole("slider");
  assert.equal(await slider.inputValue(), "0", "a strip of the calendar must not start playback");

  for (const [width, height] of [[412, 785], [390, 745], [393, 659], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForFunction(() => {
      const marker = document.querySelector(".duplicate");
      return marker && marker.getBoundingClientRect().bottom <= innerHeight &&
        Number(getComputedStyle(marker).opacity) >= 0.7;
    }, null, { timeout: 3200 });
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.locator(".timeline b").textContent(), "00:08");
  }
});

test("automatic playback opens on the drag and returns to normal speed at the duplicate", async (t) => {
  const page = await open(t);
  for (const width of [375, 390, 1440]) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    const time = () => page.getByRole("slider").evaluate((el) => el.valueAsNumber);
    assert.ok(await time() >= 2.6);
    await page.locator(".duplicate").waitFor({ timeout: 3100 });
    assert.equal(await page.locator(".speed code").textContent(), "1×");
    assert.ok(await time() >= 8);
  }
});

test("the sign-in hint only redirects the production root and keeps /home available", async (t) => {
  const page = await open(t, { viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  const dashboard = "https://app.infiniview.dev/?from=site";
  const request = (path, cookie = "iv_signed_in=1", host = "infiniview.dev", method = "GET") =>
    page.request.fetch(baseURL + path, { headers: { host, cookie }, method, maxRedirects: 0 });
  for (const method of ["GET", "HEAD"]) {
    const response = await request("/?source=demo", undefined, undefined, method);
    assert.equal(response.status(), 307);
    assert.equal(response.headers().location, dashboard);
    assert.match(response.headers()["cache-control"], /private, no-store/);
    assert.match(response.headers().vary, /Cookie/i);
  }
  for (const [path, cookie, host] of [
    ["/", ""], ["/", "iv_signed_in=0"], ["/", "iv_signed_in=11"], ["/", "session=1"],
    ["/", "iv_signed_in=1", "preview.infiniview.dev"], ["/home", ""],
    ["/home", "iv_signed_in=1", "preview.infiniview.dev"], ["/pricing"], ["/preview"],
  ]) {
    const response = await request(path, cookie, host);
    assert.equal(response.status(), 200, path);
    const html = await response.text();
    assert.ok(!html.includes('href="https://app.infiniview.dev/'));
    assert.doesNotMatch(html, /<a\b[^>]*href="\/(?:#|")/);
    if (path === "/pricing") {
      for (const href of ["/home", "/home#how-it-works", "/home#post-quantum"]) {
        assert.ok(html.includes(`href="${href}"`), href);
      }
    }
    if (path === "/preview") {
      assert.ok(html.includes('href="/home"'));
      assert.ok(html.includes('href="/home#waitlist"'));
    }
    if (path === "/" || path === "/home") {
      assert.match(html, /See the bug happen/);
      assert.match(html, /Join the waitlist/);
    }
  }
  const signedIn = await request("/home");
  assert.equal(signedIn.status(), 200);
  assert.match(signedIn.headers()["cache-control"], /no-store/);
  await page.route(baseURL + "/home", route => route.fulfill({ response: signedIn }));
  await page.goto("/home", { waitUntil: "networkidle" });
  assert.equal(await page.locator("header").count(), 1);
  assert.equal(await page.locator("h1").innerText(), "See the bug happen");
  assert.equal(new URL(await page.locator('link[rel="canonical"]').getAttribute("href")).href, "https://infiniview.dev/");
  assert.equal(new URL(await page.locator('meta[property="og:url"]').getAttribute("content")).href, "https://infiniview.dev/");
  assert.equal(await page.locator("form").count(), 0);
  assert.equal(await page.locator('a[href="#waitlist"]').count(), 0);
  assert.equal(await page.getByRole("link", { name: "Sign in" }).count(), 0);
  for (const selector of ["header .access", ".actions .primary", ".shore .primary"]) {
    assert.equal(await page.locator(selector).getAttribute("href"), dashboard);
  }
  assert.equal(await page.locator('.actions a[href="/preview"]').count(), 1);
  if (process.env.SIGNED_IN_HOME_SCREENSHOT) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: process.env.SIGNED_IN_HOME_SCREENSHOT, type: "jpeg", quality: 92 });
  }
});

test("all public routes have complete search and share metadata", async (t) => {
  const origin = "https://infiniview.dev";
  const page = await browser.newPage({ javaScriptEnabled: false, userAgent: "Twitterbot/1.0" });
  t.after(() => page.close());
  const routes = JSON.parse(await readFile(".next/app-path-routes-manifest.json", "utf8"));
  const paths = Object.entries(routes)
    .filter(([key]) => key.endsWith("/page") && !["/_not-found/page", "/_global-error/page"].includes(key))
    .map(([, path]) => path).sort();
  assert.ok(paths.includes("/"));
  // /home is an alias with the same canonical URL and share card as /.
  assert.ok(paths.includes("/home"));
  paths.splice(paths.indexOf("/home"), 1);
  const xml = await (await fetch(baseURL + "/sitemap.xml")).text();
  const legal = ["/terms", "/privacy"];
  for (const route of legal) assert.ok(paths.includes(route));
  const entries = [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map((m) => m[1]);
  assert.deepEqual(entries.map((entry) => {
    assert.match(entry, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    return entry.match(/<loc>(.*?)<\/loc>/)[1];
  }).sort(), paths.map((path) => origin + path));

  const images = new Set();
  const checked = new Map();
  async function verifyAsset(href) {
    const url = new URL(href);
    assert.equal(url.origin, origin);
    if (!checked.has(href)) {
      const response = await fetch(baseURL + url.pathname + url.search);
      assert.equal(response.status, 200, href);
      const digest = createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
      assert.equal(url.search, "?v=" + digest.slice(0, 16));
      checked.set(href, digest);
    }
    return checked.get(href);
  }
  const manifest = await (await fetch(baseURL + "/manifest.webmanifest")).json();
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes), ["192x192", "512x512", "512x512"]);
  assert.equal(manifest.icons[2].purpose, "maskable");
  for (const icon of manifest.icons) await verifyAsset(icon.src);
  const titles = new Set();
  const descriptions = new Set();
  const preview = process.env.VERCEL_ENV === "preview";
  for (const path of [...paths, "/missing"]) {
    const missing = path === "/missing";
    const response = await page.goto(baseURL + path);
    assert.equal(response.status(), missing ? 404 : 200, path);
    assert.equal(/noindex/i.test(response.headers()["x-robots-tag"]), preview, path);
    assert.ok((await page.locator("footer").innerText()).includes("© " + new Date().getUTCFullYear() + " Infiniflop Labs"));
    const meta = (field) => page.locator(`meta[name="${field}"], meta[property="${field}"]`).getAttribute("content");
    const colors = await page.locator('meta[name="theme-color"]').evaluateAll((els) => els.map((e) => e.content));
    assert.deepEqual(colors, ["#fcfdfb"]);
    assert.equal(await meta("application-name"), "Infiniview");
    assert.equal(await meta("color-scheme"), "light");
    const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
    assert.deepEqual(icons.map((href) => new URL(href).pathname), ["/favicon.ico", "/icon.svg", "/icon1.png", "/apple-icon.png"]);
    for (const href of icons) await verifyAsset(href);
    const robots = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((e) => e.content));
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const href of legal) {
        const link = page.locator(`footer a[href="${href}"]`);
        assert.ok(await link.isVisible(), path + href);
        const box = await link.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width, path + href);
      }
    }
    if (path === "/") assert.ok(await page.locator('.questions a[href="/privacy"]').isVisible());
    if (legal.includes(path)) {
      assert.deepEqual(robots, [preview ? "noindex, follow" : "index, follow"]);
      const copy = await page.locator("main").innerText();
      assert.doesNotMatch(copy + await page.title() + await meta("description"), /draft|not in effect|\[|\]/i);
      assert.ok(copy.includes("Operator: Infiniflop Labs"));
      assert.ok(copy.includes("Effective date: December 30, 2026"));
      assert.ok(await page.locator('main a[href="mailto:hello@infiniflop.com"]').isVisible());
      if (path === "/privacy") assert.ok(copy.includes("Infiniview's use and transfer of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements."));
      assert.ok(await page.locator("main").innerText().then(text => text.includes("18") && text.includes("United States")));
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      }
      const other = legal.find(route => route !== path);
      assert.ok(await page.locator(`main nav a[href="${other}"]`).isVisible());
      if (path === "/privacy") await page.getByText(/survive account deletion/).waitFor();
    } else if (missing) {
      assert.ok(robots.length && robots.every((value) => value.startsWith("noindex")));
    } else {
      assert.deepEqual(robots, [preview ? "noindex, follow" : "index, follow"]);
    }
    const title = await page.title();
    const description = await meta("description");
    assert.ok((missing ? title === "Page not found | Infiniview" : title.length >= 50) && title.length <= 60 && !titles.has(title), title);
    assert.ok(description && description.length <= 160 && !descriptions.has(description), description);
    titles.add(title);
    descriptions.add(description);
    const canonical = page.locator('link[rel="canonical"]');
    if (missing) {
      assert.equal(await canonical.count(), 0);
      assert.match(description, /Infiniview reviews/);
    } else {
      assert.equal(new URL(await canonical.getAttribute("href")).href, origin + path);
    }
    assert.equal(new URL(await meta("og:url")).href, origin + (missing ? "/404" : path));
    assert.equal(await meta("twitter:card"), "summary_large_image");
    assert.equal(await meta("og:image:width"), "1200");
    assert.equal(await meta("og:image:height"), "630");
    for (const network of ["og", "twitter"]) {
      assert.equal(await meta(network + ":title"), title);
      assert.equal(await meta(network + ":description"), description);
      assert.ok(await meta(network + ":image:alt"));
      const image = new URL(await meta(network + ":image"));
      assert.equal(image.origin, origin);
      assert.match(image.search, /^\?v=[a-f0-9]{16}$/);
      const dimensions = await page.evaluate(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }, image.pathname + image.search);
      assert.deepEqual(dimensions, [1200, 630]);
    }
    assert.equal(await meta("twitter:image"), await meta("og:image"));
    const digest = await verifyAsset(await meta("og:image"));
    assert.ok(!images.has(digest), "Duplicate share image for " + path);
    images.add(digest);
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    assert.equal(ld["@context"], "https://schema.org");
    const graph = new Map(ld["@graph"].map((node) => [node["@type"], node]));
    const org = graph.get("Organization");
    assert.equal(org.logo, manifest.icons[1].src);
    for (const type of ["SoftwareApplication", "WebSite", "Organization"]) {
      const node = graph.get(type);
      assert.ok(node.name && new URL(node.url).protocol === "https:");
      if (node !== org) assert.equal(node.publisher["@id"], org["@id"]);
    }
  }
});

for (const [path, width, selector] of [
  ["/", 1440, 'header a[href="#post-quantum"]'],
  ["/home", 390, 'header a[href="#how-it-works"]'],
  ["/pricing", 1440, '.plans a'],
]) {
  test(`fragment glide, cancellation and reduced motion on ${path} at ${width}px`, async t => {
    const page = await open(t, { viewport: { width, height: 800 } });
    await page.goto(path, { waitUntil: "networkidle" });
    const link = page.locator(selector);
    const hash = await link.getAttribute("href");
    async function activate() {
      if (width === 390) await page.locator(".menu button").click();
      await link.click();
      await page.locator(hash + ":focus").waitFor();
    }
    await activate();
    await page.waitForFunction(() => scrollY > 10);
    const remaining = () => page.evaluate(hash => Math.min(
      document.querySelector(hash).getBoundingClientRect().top - document.querySelector("header").offsetHeight,
      document.documentElement.scrollHeight - innerHeight - scrollY,
    ), hash);
    assert.ok(await remaining() > 5);
    await page.evaluate(type => window.dispatchEvent(new Event(type)), width === 390 ? "touchstart" : "wheel");
    const position = await page.evaluate(() => scrollY);
    await page.waitForTimeout(850);
    assert.equal(await page.evaluate(() => scrollY), position);
    await page.goBack();
    await page.waitForFunction(() => scrollY === 0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await activate();
    assert.ok(Math.abs(await remaining()) < 1);
    assert.equal(new URL(page.url()).hash, hash);
  });
}

test("public Markdown and the service catalog describe the invitation boundary", async () => {
  const index = await (await fetch(baseURL + "/llms.txt")).text();
  for (const name of ["index", "home", "pricing", "preview", "auth", "waitlist"]) {
    const response = await fetch(baseURL + "/" + name + ".md");
    assert.equal(response.status, 200, name);
    assert.match(response.headers.get("content-type"), /^text\/markdown/);
    assert.match(await response.text(), /^# /);
    assert.ok(index.includes("/" + name + ".md"), name);
  }
  const catalog = await fetch(baseURL + "/.well-known/api-catalog");
  assert.match(catalog.headers.get("content-type"), /^application\/linkset\+json/);
  const { linkset } = await catalog.json();
  assert.ok(linkset.some(entry => entry.anchor === "https://infiniview.dev/api/waitlist"));
  const home = await fetch(baseURL + "/home");
  assert.match(home.headers.get("link"), /api-catalog/);
  assert.match(home.headers.get("link"), /home\.md/);
});

test("programmatic waitlist requires consent and US eligibility and shares the abuse limit", async () => {
  const email = "agent@example.com";
  const submit = (body, headers = {}) => fetch(baseURL + "/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "192.0.2.201", ...headers },
    body: JSON.stringify(body),
  });
  const valid = { email, consent: true, country: "US" };
  assert.equal((await submit(valid, { origin: "https://example.org" })).status, 403);
  for (const body of [{ email }, { ...valid, consent: "true" }, { ...valid, country: "CA" }]) {
    assert.equal((await submit(body)).status, 403);
  }
  assert.equal((await submit({ ...valid, padding: "x".repeat(2048) })).status, 413);
  for (let i = 0; i < 4; i++) assert.equal((await submit(valid)).status, 503);
  const limited = await submit(valid);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "600");
});

test("Pricing and the demo use prefetched route data from the homepage", async t => {
  for (const [selector, path, heading] of [
    ["header nav", "/pricing", ".pricing h1"],
    [".actions", "/preview", ".iv-demo h1"],
  ]) {
    const page = await open(t);
    const requests = [];
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname === path && url.searchParams.has("_rsc")) requests.push(url.href);
    });
    await page.goto("/home", { waitUntil: "networkidle" });
    assert.ok(requests.length > 0);
    const prefetched = requests.length;
    await page.locator(`${selector} a[href="${path}"]`).evaluate(link => link.click());
    await page.locator(heading).waitFor();
    assert.equal(requests.length, prefetched);
  }
});

test("waitlist requires an affirmative choice before sending the address", async t => {
  for (const path of ["/", "/pricing"]) {
    const page = await open(t);
    await page.goto(path, { waitUntil: "networkidle" });
    const consent = page.getByRole("checkbox", { name: /in the US and want waitlist emails/ });
    assert.equal(await consent.isChecked(), false);
    const submissions = [];
    await page.route("**/api/waitlist", route => {
      submissions.push(route.request().postDataJSON());
      return route.fulfill({ json: { success: true } });
    });
    await page.locator("#join-email").fill("person@example.com");
    await page.locator("#join button").click();
    await page.locator("#join input:invalid:focus").waitFor();
    assert.deepEqual(submissions, []);
    await consent.check();
    await page.locator("#join button").click();
    await page.locator("#join.done").waitFor();
    assert.deepEqual(submissions, [{ email: "person@example.com", country: "US", consent: true }]);
  }
});

test("native waitlist blocks unchecked consent before posting", async t => {
  const page = await open(t, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await page.goto("/home");
  await page.locator("#join-email").fill("person@example.com");
  const requests = [];
  await page.route("**/api/waitlist", route => {
    requests.push(route.request().postData());
    return route.fulfill({ body: "Saved" });
  });
  await page.locator("#join button").click();
  const consent = page.locator("#join input[name=usConsent]");
  assert.ok(await consent.evaluate(el => el === document.activeElement && el.validity.valueMissing));
  assert.deepEqual(requests, []);
  await consent.check();
  await page.locator("#join button").click();
  await page.waitForURL("**/api/waitlist");
  assert.deepEqual(Object.fromEntries(new URLSearchParams(requests[0])), { email: "person@example.com", usConsent: "US" });
});

for (const width of [1440, 390]) {
  test(`marketing nav follows scroll direction without moving content at ${width}px`, async (t) => {
    const page = await open(t, { viewport: { width, height: width === 390 ? 844 : 900 }, reducedMotion: "reduce" });
    const bar = page.locator(".marketing-nav");
    const scroll = (y) => page.evaluate(async (top) => {
      scrollTo(0, top);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, y);
    for (const route of ["/", "/home", "/pricing"]) {
      await page.goto(route, { waitUntil: "networkidle" });
      const heading = page.locator("h1").first();
      const start = (await heading.boundingBox()).y;
      await scroll(250);
      assert.ok((await bar.boundingBox()).y < 0);
      await scroll(245);
      assert.ok((await bar.boundingBox()).y < 0);
      await scroll(244);
      assert.equal((await bar.boundingBox()).y, 0);
      assert.equal((await heading.boundingBox()).y + 244, start);
      await scroll(300);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      assert.equal(await bar.locator(":focus-visible").count(), 1);
      assert.equal((await bar.boundingBox()).y, 0);
    }
    await page.goto("/preview");
    assert.equal(await bar.count(), 0);
  });
}
