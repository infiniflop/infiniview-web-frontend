// Run against the production build. Neither engine needs credentials or a database.
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium, webkit } from "playwright";

const availability = "Overlapping availability searches load the same week twice";
const format = "Exported invitations omit the signature format version";
const leadSeverities = ["High", "High", "Medium", "Low"];
const leadStatuses = ["Reproduced", "Reproduced", "Reproduced", "Not runtime-tested"];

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
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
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
        await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name, exact: true }).press("Enter");
      }
      const severities = rows => rows.locator(".severity").allInnerTexts();
      const reviewRows = page.locator("a.finding-row");
      async function filterReviews(label) {
        await button(new RegExp("^" + label)).press("Enter");
      }
      async function assertCounts(done, running) {
        const total = done + running + 1;
        assert.equal(await page.locator(".overview p").innerText(), total + " reviews");
        const counts = [done, running, 0, 1];
        const labels = ["Done", "Running", "Queued", "Did not finish"];
        assert.deepEqual(await page.locator(".filters button").allTextContents(),
          ["All" + total, ...labels.map((label, i) => label + counts[i])]);
      }
      const highCount = () => page.locator(".stats > div").last().innerText().then(text => text.replace(/\s+/g, " "));
      await check(".review-list");
      await assertCounts(5, 0);
      const notice = page.getByRole("region", { name: "Infiniview early access notice" });
      assert.equal(await notice.locator("span").first().evaluate(el => el.offsetHeight === parseFloat(getComputedStyle(el).lineHeight)), true);
      assert.equal(await page.locator('a[href*="app.infiniview.dev"]').count(), 0);
      assert.equal(await notice.getByRole("link", { name: "Limitations" }).isVisible(), width === 1440);
      await button("Hide the early access notice").click();
      assert.equal(await notice.count(), 0);
      await link(/Open review Show local time/).click();
      await check(".summary");
      assert.equal(await page.locator(".summary h2").innerText(), "This scan failed.");
      assert.ok(await page.getByText("No checks ran.").isHidden());
      await page.locator(".summary summary").click();
      assert.ok(await page.getByText("No checks ran.").isVisible());
      assert.ok(await button("Run again").isVisible());
      await navigate("Reviews");
      await check(".review-list");
      assert.equal(await page.locator(".review-grid.labels span").first().textContent(), "Review");
      assert.equal(await highCount(), "4 critical or high findings");
      for (const colorScheme of ["dark", "light"]) {
        await page.emulateMedia({ colorScheme });
        assert.equal(await page.locator(".iv-demo").evaluate(el => getComputedStyle(el).colorScheme), "light");
      }
      await button(/Open actions for Let people drag/).click();
      assert.equal(await button("Run again").count(), 0);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+k");
      await page.getByLabel("Search reviews and findings").fill("move");
      assert.deepEqual(await page.locator("dialog a[href*='finding=']").evaluateAll(links =>
        links.map(a => new URL(a.href).searchParams.get("finding"))), ["organizer", "moves", "duplicate", "failed-move"]);
      await page.keyboard.press("Escape");
      await page.locator("dialog").waitFor({state: "hidden"});
      await link(/Open review Let people drag/).press("Enter");
      await check(".kinds");
      assert.deepEqual(await severities(reviewRows), leadSeverities);
      await link(/Open finding Moving/).press("Enter");
      await check(".interaction");
      assert.ok(await page.getByRole("tab", { name: "Evidence", selected: true }).isVisible());
      const scrubber = page.getByRole("slider", { name: "Replay time" });
      await scrubber.press("Home");
      assert.equal(await page.locator(".meeting").count(), 1);
      await scrubber.press("End");
      assert.equal(await page.locator(".meeting").count(), 2);
      assert.equal(await page.locator(".states span").nth(1).innerText(), "Reproduced");
      await link("Back to review").press("Enter");
      assert.equal(await button("New review").count(), 0);
      await button(/Open actions for Let people drag/).click();
      await button("Feedback").click();
      await button("Useful").click();
      await page.keyboard.press("Escape");
      await button(/Open actions for Let people drag/).click();
      await button("Feedback").click();
      assert.equal(await button("Useful").getAttribute("aria-pressed"), "true");
      await page.keyboard.press("Escape");
      await navigate("Reviews");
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
      const frame = page.locator(".monitor .calendar-frame");
      assert.equal(await frame.count(), 1);
      assert.ok(await frame.isHidden());
      assert.equal(await page.locator('.stages [aria-current="step"]').getAttribute("data-past"), "false");
      const results = page.locator(".live-columns a:visible");
      assert.equal(await results.count(), 0);
      await results.first().waitFor();
      assert.ok(await frame.isVisible());
      assert.ok(await results.count() < 4);
      assert.equal(await results.first().locator("small").innerText(), "Testing");
      assert.deepEqual(await geometry(), initial);
      await page.locator('.stages [aria-current="step"]').filter({ hasText: "Testing" }).waitFor();
      assert.deepEqual(await severities(results), ["High", "High", "Low", "Medium"]);
      assert.deepEqual(await results.locator("small").allInnerTexts(), ["Reproduced", "Reproduced", "Not runtime-tested", "Reproduced"]);
      await page.getByText("Scan complete", { exact: true }).waitFor({ timeout: 10000 });
      assert.equal(await page.locator(".live-columns p:visible").count(), 8);
      assert.equal(await page.locator('.stages [data-past="true"]').count(), 8);
      assert.equal(await results.count(), 4);
      assert.deepEqual(await severities(results), leadSeverities);
      assert.deepEqual(await results.locator("small").allInnerTexts(), leadStatuses);
      assert.equal(await page.locator(".live-columns").getByText("Testing", { exact: true }).count(), 0);
      assert.deepEqual(await geometry(), initial);
      await check(".live");
      await link("Open review").press("Enter");
      await check(".kinds");
      assert.deepEqual(await severities(reviewRows), leadSeverities);
      assert.deepEqual(await reviewRows.locator(".verification span:first-child").allInnerTexts(), leadStatuses);
      assert.ok(await page.locator(".kinds").evaluate(el => el.scrollWidth === el.clientWidth));
      assert.equal(await page.locator(".summary strong").innerText(), "4");
      assert.equal(await page.locator(".kinds button").evaluateAll(nodes => new Set(nodes.map(el => el.offsetTop)).size), 1);
      assert.match(await page.locator(".summary").innerText(), /Viewers can move/);
      await navigate("Findings");
      await check(".inventory-filters");
      assert.equal(await page.locator("a.finding-row").count(), 14);
      assert.equal(await page.locator("a.finding-row .severity").first().innerText(), "Critical");
      assert.deepEqual(await severities(reviewRows), ["Critical", ...Array(5).fill("High"), ...Array(4).fill("Medium"), ...Array(4).fill("Low")]);
      await page.getByRole("combobox", { name: "Severity" }).selectOption("High");
      await page.getByRole("combobox", { name: "Category" }).selectOption("Security");
      await page.getByRole("combobox", { name: "Verification" }).selectOption("Reproduced");
      await page.getByPlaceholder("Title, file or rule").fill("demo-calendar");
      const rows = page.locator("a.finding-row");
      assert.equal(await rows.count(), 1);
      await rows.press("Enter");
      await check(".evidence-grid");
      assert.equal(await page.locator(".states span").nth(1).innerText(), "Reproduced");
      assert.ok(await page.getByRole("tab", { name: "Evidence" }).isVisible());
      assert.ok(await page.getByRole("tab", { name: "Code", selected: true }).isVisible());
      await page.getByRole("tab", { name: "Fix" }).click();
      assert.equal(await button("Copy fix prompt").count(), 1);
      const evidence = await download(page, "Download evidence bundle");
      assert.equal(evidence.id, "organizer");
      await button("Copy fix prompt").click();
      await button("Copied").waitFor();
      assert.ok((await page.evaluate(() => window.copied)).includes(evidence.fix));
      await button("Suppress for this repo").press("Enter");
      await link("Back to findings").press("Enter");
      await page.getByText("No findings match these filters.").waitFor();
      await navigate("Reviews");
      await check(".stats");
      assert.equal(await page.locator(".stats strong").last().innerText(), "4");
      await navigate("Findings");
      await button(/^Suppressed/).click();
      assert.equal(await page.getByLabel("Search suppressions").inputValue(), "");
      await page.getByLabel("Search suppressions").fill("examples/calendar");
      assert.equal(await rows.count(), 1);
      await rows.press("Enter");
      await button("Remove suppression").press("Enter");
      await page.keyboard.press("Escape");
      await page.getByRole("group", { name: "Finding status" }).getByRole("button", { name: /^Open/ }).click();
      await rows.waitFor();
      await navigate("History");
      await check(".history-row");
      await button("Compare Calendar on demo-calendar").click();
      await check(".comparison");
      await page.getByRole("combobox", { name: "Compare with" }).selectOption("reschedule");
      assert.deepEqual(await page.locator(".comparison h3").allInnerTexts(), ["Compared with a chosen run", "How it ran"]);
      assert.match(await page.locator(".comparison").innerText(), /4 recurring/);
      await button("Close Calendar on demo-calendar").click();
      await link(/Calendar on demo-calendar/).press("Enter");
      await check(".summary");
      await page.keyboard.press("Control+k");
      await page.getByLabel("Search reviews and findings").fill("Sign calendar invitations");
      await page.locator("dialog a").press("Enter");
      await page.locator(".crypto summary").click();
      assert.deepEqual(await severities(reviewRows), ["Medium", "Low"]);
      assert.equal(await reviewRows.last().locator("b").innerText(), format);
      await check(".crypto pre");
      assert.deepEqual(await download(page, "Download JSON"), JSON.parse(await page.locator(".crypto pre").innerText()));
      await navigate("Settings");
      await check(".preferences");
      const notify = page.getByRole("switch", { name: "Email on scan completion" });
      await notify.press("Space");
      await button("Add variable").click();
      await page.getByLabel("Variable name").fill("CALENDAR_LOCALE");
      await page.getByLabel("Placeholder value").fill("en");
      await button("Save variable").click();
      await page.getByText("CALENDAR_LOCALE", {exact:true}).waitFor();
      assert.equal(await page.getByLabel("CALENDAR_TZ").inputValue(), "Asia/Tokyo");
      await navigate("Reviews");
      await check(".stats");
      assert.equal(await page.locator(".stats strong").last().innerText(), "6");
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
      assert.equal(await page.getByText("CALENDAR_LOCALE", {exact:true}).count(), 0);
      await page.getByText("180 days", {exact:true}).waitFor();
      assert.equal(await page.getByLabel("CALENDAR_TZ").inputValue(), "UTC");
      await check(".preferences");
      assert.equal(await button("New review").count(), 0);
      await navigate("Reviews");
      await button("New review").click();
      await button(/examples\/calendar/).click();
      await button("Start scan").click();
      await check(".live");
      await navigate("Reviews");
      await check(".review-list");
      await assertCounts(5, 1);
      await filterReviews("Running");
      assert.equal(await page.locator(".review-row").count(), 1);
      await link("Open review Calendar on main").press("Enter");
      await check(".live");
      await page.getByText("Scan complete", { exact: true }).waitFor({ timeout: 12000 });
      assert.equal(await results.count(), 4);
      assert.deepEqual(await severities(results), ["Medium", "Medium", "Low", "Low"]);
      const mainTitles = [availability, "Invitation readers accept only one signature format", "A cancelled search keeps reading calendars", format];
      assert.deepEqual(await results.evaluateAll(links => links.map(a => a.children[1].firstChild.textContent)), mainTitles);
      await link("Back to reviews").click();
      await check(".review-list");
      await assertCounts(6, 0);
      assert.equal(await page.locator(".review-row").count(), 0);
      await filterReviews("All");
      assert.equal(await page.locator(".review-row").count(), 7);
      assert.equal(await page.locator(".review-row b").first().innerText(), "Calendar on main");
      await navigate("History");
      await check(".history-row");
      assert.equal(await page.locator(".history-row").count(), 7);
      assert.match(await page.locator(".history-row").first().innerText(), /4 findings/);
      await link(/Calendar on main/).press("Enter");
      await check(".summary");
      assert.deepEqual(await reviewRows.locator("b").allInnerTexts(), mainTitles);
      assert.equal(await page.locator(".summary p").innerText(), mainTitles.join(". ") + ".");
      await page.keyboard.press("Control+k");
      for (const title of [availability, format]) {
        await page.getByLabel("Search reviews and findings").fill(title);
        assert.deepEqual(await page.locator("dialog a code").allInnerTexts(), ["main", title === availability ? "perf/free-busy" : "chore/invite-signing"]);
      }
      await page.keyboard.press("Escape");
      await navigate("Reviews");
      await button(/Open actions for Let people drag/).click();
      await button("Archive review").click();
      for (const [title, expected] of [["Revoked links", "1 critical or high finding"], ["Shared events", "0 critical or high findings"]]) {
        await link(/Open review Share a calendar/).press("Enter");
        await link(new RegExp("Open finding " + title)).press("Enter");
        await button("Suppress for this repo").press("Enter");
        await navigate("Reviews");
        await check(".review-list");
        assert.equal(await highCount(), expected);
      }
    });
  }
}
