// Run against the production build. Neither engine needs credentials or a database.
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium, webkit } from "playwright";

let baseURL, server;
before(async () => {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"],
    { stdio: ["ignore", "pipe", "inherit"] });
  baseURL = await new Promise((resolve, reject) => {
    server.once("exit", () => reject(Error("Run pnpm build before testing")));
    server.stdout.on("data", bytes => {
      const address = bytes.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (address) resolve(address[0]);
    });
  });
});
after(() => server?.kill());

test("the demo workspace ships only with the preview route", async () => {
  const manifest = route => readFile(`.next/server/app/${route}/page_client-reference-manifest.js`, "utf8");
  const workspace = /src\/app\/preview\/workspace\.tsx/;
  assert.match(await manifest("preview"), workspace);
  assert.doesNotMatch(await manifest("(site)"), workspace);
  assert.doesNotMatch(await manifest("(site)/pricing"), workspace);
  async function clientCode(route) {
    const html = await (await fetch(baseURL + route)).text();
    const scripts = Array.from(html.matchAll(/<script[^>]+src="(\/_next\/static\/chunks\/[^"]+\.js)"/g));
    assert.ok(scripts.length);
    return (await Promise.all(scripts.map(([, src]) => readFile(src.replace("/_next/", ".next/"), "utf8")))).join("\n");
  }
  assert.match(await clientCode("/preview"), /Prepared the calendar workspace/);
  assert.doesNotMatch(await clientCode("/"), /Prepared the calendar workspace|examples\/calendar|Reset demo/);
});

async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name }).click(),
  ]);
  return JSON.parse(await readFile(await file.path(), "utf8"));
}

for (const engine of [chromium, webkit]) {
  for (const width of [1440, 390]) {
    test(`${engine.name()} demo at ${width}px stays local and stable through a scan`, async t => {
      const browser = await engine.launch({ headless: true });
      t.after(() => browser.close());
      const page = await browser.newPage({
        baseURL, viewport: { width, height: width === 390 ? 844 : 900 },
        reducedMotion: width === 390 ? "reduce" : "no-preference",
      });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: { async writeText(value) { window.copied = value; } },
        });
        window.shifts = 0;
        if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shifts += entry.value;
          }).observe({ type: "layout-shift", buffered: true });
        }
      });
      await page.goto("/preview", { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      page.on("request", req => {
        if (req.url().startsWith("http")) errors.push(req.url());
      });
      const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
      const link = name => page.getByRole("link", { name, exact: typeof name === "string" });
      const check = async selector => {
        await page.locator(selector).first().waitFor();
        assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, window.shifts]), [width, 0], selector);
        assert.deepEqual(errors, []);
      };
      async function navigate(name) {
        if (width === 390) await button("Open menu").press("Enter");
        await link(name).press("Enter");
      }
      await check(".review-list");
      await button("New review").press("Enter");
      await page.getByLabel("Search repositories").fill("calendar");
      await button(/examples\/calendar/).press("Enter");
      await page.getByLabel("Branch", { exact: true }).fill("demo-calendar");
      await page.getByLabel("Branch", { exact: true }).press("Enter");
      assert.ok(await button("Start scan").isVisible());
      await page.locator(".picker summary").press("Enter");
      const paths = page.getByLabel("Scan only these paths");
      await paths.fill("../");
      assert.ok(await button("Start scan").isDisabled());
      await paths.fill("src");
      await page.getByLabel("CALENDAR_TZ").selectOption("Asia/Tokyo");
      await check(".picker textarea");
      await button("Start scan").press("Enter");
      await check(".live");
      const geometry = () => page.locator(".live h1, .live .button, .stages, .live-columns h2, .live-columns").evaluateAll(nodes =>
        nodes.map(el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]));
      const initial = await geometry();
      const results = page.locator(".live-columns a:visible");
      assert.equal(await results.count(), 0);
      await results.first().waitFor();
      assert.ok(await results.count() < 5);
      assert.deepEqual(await geometry(), initial);
      await page.getByText("Scan complete", { exact: true }).waitFor({ timeout: 10000 });
      assert.equal(await page.locator(".live-columns p:visible").count(), 8);
      assert.equal(await results.count(), 5);
      assert.deepEqual(await geometry(), initial);
      await check(".live");
      await link("Open review").press("Enter");
      await check(".kinds");
      assert.equal(await page.locator(".kinds button").evaluateAll(nodes => new Set(nodes.map(el => el.offsetTop)).size), 1);
      assert.match(await page.locator(".summary").innerText(), /Asia\/Tokyo/);
      await navigate("Findings");
      await check(".inventory-filters");
      await page.getByRole("combobox", { name: "Severity" }).selectOption("High");
      await page.getByRole("combobox", { name: "Category" }).selectOption("Security");
      await page.getByPlaceholder("Title, file or branch").fill("demo-calendar");
      const rows = page.locator("a.finding-row");
      assert.equal(await rows.count(), 1);
      await rows.press("Enter");
      await check(".evidence-grid");
      const evidence = await download(page, "Download evidence bundle");
      assert.equal(evidence.id, "notes");
      await button("Copy fix prompt").click();
      await button("Copied").waitFor();
      assert.ok((await page.evaluate(() => window.copied)).includes(evidence.fix));
      await button("Suppress for this repo").press("Enter");
      await link("Back to findings").press("Enter");
      await page.getByText("No findings match these filters.").waitFor();
      await navigate("Reviews");
      await check(".stats");
      assert.equal(await page.locator(".stats strong").last().innerText(), "0");
      await navigate("Findings");
      await button(/^Suppressed/).click();
      await rows.press("Enter");
      await button("Remove suppression").press("Enter");
      await page.keyboard.press("Escape");
      await page.getByRole("group", { name: "Finding status" }).getByRole("button", { name: /^Open/ }).click();
      await rows.waitFor();
      await navigate("History");
      await check(".history-row");
      await link(/Calendar on demo-calendar/).press("Enter");
      await check(".summary");
      await page.keyboard.press("Control+k");
      await page.getByLabel("Search reviews and findings").fill("post-quantum");
      await page.locator("dialog a").press("Enter");
      await page.locator(".crypto summary").click();
      await check(".crypto pre");
      assert.deepEqual(await download(page, "Download JSON"), JSON.parse(await page.locator(".crypto pre").innerText()));
      await navigate("Settings");
      await check(".preferences");
      const notify = page.getByRole("switch", { name: "Email on scan completion" });
      await notify.press("Space");
      assert.equal(await page.getByLabel("CALENDAR_TZ").inputValue(), "Asia/Tokyo");
      await navigate("Reviews");
      await check(".stats");
      assert.equal(await page.locator(".stats strong").last().innerText(), "1");
      await button("Open actions for Calendar on demo-calendar").click();
      await button("Run again").click();
      await button("Stop scan").click();
      await check(".summary");
      await button("Open actions for Calendar on demo-calendar").click();
      await button("Archive review").click();
      await navigate("History");
      await button("Archived").click();
      await button("Restore").click();
      await navigate("Settings");
      assert.ok(await notify.isChecked());
      await button("Reset demo").click();
      await check(".review-list");
      assert.equal(await page.locator(".review-row").count(), 6);
      await navigate("Settings");
      assert.ok(!(await notify.isChecked()));
      assert.equal(await page.getByLabel("CALENDAR_TZ").inputValue(), "UTC");
      await check(".preferences");
    });
  }
}
