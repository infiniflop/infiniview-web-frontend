import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";
import { chromium } from "playwright";

const app = next({ dev: false, hostname: "127.0.0.1" });
let server, browser, baseURL;

before(async () => {
  await app.prepare();
  server = createServer(app.getRequestHandler()).listen(0, "127.0.0.1");
  await once(server, "listening");
  baseURL = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
  await app.close();
});

async function open(t, path, options = {}) {
  const page = await browser.newPage({ baseURL, ...options });
  t.after(() => page.close());
  await page.goto(path);
  return page;
}

async function assertInView(locator) {
  await locator.waitFor();
  const box = await locator.boundingBox();
  const height = locator.page().viewportSize().height;
  assert.ok(
    box.y >= 0 && box.y + box.height <= height,
    `Expected ${locator} in view at height ${height}, got y=${box.y}`,
  );
}

test("the sample exposes calendar evidence and remediation without JavaScript", async (t) => {
  const page = await open(t, "/preview", {
    javaScriptEnabled: false,
    viewport: { width: 375, height: 568 },
  });
  await page.getByRole("link", { name: /Open review Let people drag/ }).click();
  await page.getByRole("link", { name: /Open finding Moving/ }).click();
  await assertInView(page.getByText("PATCH /events/42"));
  await assertInView(page.getByText("Response 200 OK"));
  await page.getByRole("tab", { name: "Fix" }).click();
  await assertInView(page.getByText(/Replace the original calendar entry/));
});

test("Back to review restores focus on short screens", async (t) => {
  const page = await open(t, "/preview?review=reschedule&finding=duplicate", { viewport: { width: 320, height: 480 } });
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Back to review" }).press("Enter");
  const row = page.getByRole("link", { name: /Open finding Moving/ });
  await assertInView(row);
  assert.ok(await row.evaluate(el => el === document.activeElement));
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link").press("Enter");
  await assertInView(page.getByRole("link", { name: /Open review Let people drag/ }));
});

test("mobile review filters, search and menu work without leaving the workspace", async (t) => {
  const page = await open(t, "/preview", { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.waitForLoadState("networkidle");
  const status = page.getByRole("group", { name: "Filter reviews by status" });
  await status.getByRole("button", { name: /^Did not finish/ }).tap();
  assert.equal(await page.getByRole("link", { name: /Open review/ }).count(), 1);
  await page.getByRole("button", { name: "Reset demo" }).tap();
  assert.equal(await status.getByRole("button", { name: /^All/ }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Open menu" }).tap();
  await page.getByRole("dialog").getByRole("link", { name: "Reviews" }).tap();
  await page.keyboard.press("Control+k");
  await page.getByRole("searchbox").fill("free-busy");
  await page.getByRole("dialog").getByRole("link", { name: /Load availability/ }).press("Enter");
  await assertInView(page.getByRole("heading", { name: /Load availability/ }));
});

test("the marketing pages share mobile header controls and geometry", async (t) => {
  const page = await open(t, "/", { viewport: { width: 390, height: 844 } });
  let home, header;
  for (const path of ["/", "/pricing"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const geometry = await page.locator("header, header .wordmark, header .access, .menu button")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    assert.equal(geometry.length, 4);
    home ??= geometry;
    assert.deepEqual(geometry, home);
    const pixels = await page.screenshot({ animations: "disabled", clip: { x: 0, y: 0, width: 390, height: 68 } });
    header ??= pixels;
    assert.ok(header.equals(pixels), path + " header differs from home");
  }
});

test("pricing and the workspace use their respective navigation and content gutters", async (t) => {
  const page = await open(t, "/pricing", { reducedMotion: "reduce" });
  for (const path of ["/pricing", "/preview"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const width of [390, 768, 1440, 1728]) {
      await page.setViewportSize({ width, height: 900 });
      const left = async (selector) => (await page.locator(selector).boundingBox()).x;
      const nav = await left("header .wordmark");
      if (path === "/preview") {
        const rail = width >= 1024 ? 232 : 0;
        const gutter = width === 390 ? 20 : width === 768 ? 32 : 56;
        const leftEdge = rail + gutter + Math.max(0, (width - rail - 1392) / 2);
        for (const selector of ["h1", ".review-row #row-reschedule"]) assert.equal(await left(selector), leftEdge);
        const bar = await page.locator(".topbar").boundingBox();
        if (rail) assert.equal(bar.width, rail - 1);
        else assert.equal(bar.height, 66);
        const access = await page.locator(".return-bar a:last-child").boundingBox();
        assert.equal(access.x + access.width, rail ? rail - 27 : width - gutter);
        continue;
      }
      const content = width <= 768 ? nav : (width - 1056) / 2;
      const gutter = width === 390 ? 20 : Math.max(width * 0.04, (width - 1152) / 2);
      assert.ok(Math.abs(nav - gutter) < 0.02);
      if (width === 390) {
        const brand = await page.locator("footer > div").boundingBox();
        assert.ok(Math.abs(brand.x + brand.width / 2 - width / 2) < 1);
      }
      for (const selector of width === 390 ? ["footer"] : ["footer", "footer .wordmark"]) {
        assert.equal(await left(selector), nav, path + " " + width + " " + selector);
      }
      const sections = [".plans", "#faq", "#waitlist"];
      for (const selector of ["h1", ...sections]) {
        assert.equal(await left(selector), content, path + " " + width + " " + selector);
      }
    }
  }
});

test("closing an answer at the bottom keeps the footer against the viewport", async (t) => {
  const page = await open(t, "/", { viewport: { width: 1440, height: 900 } });
  for (const path of ["/", "/pricing"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const row = page.locator(".faq button").last();
    await row.click();
    await page.waitForTimeout(400);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const top = await page.evaluate(() => scrollY);
    await row.click();
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => scrollY), top);
    const end = await page.locator(".shore, body > footer").evaluate((el) => el.getBoundingClientRect().bottom);
    assert.ok(Math.abs(end - 900) < 1);
  }
});

test("evidence tabs reserve the tallest panel and keep finding actions stationary", async (t) => {
  const page = await open(t, "/preview?view=evidence", { reducedMotion: "reduce" });
  await page.waitForLoadState("networkidle");
  for (const width of [390, 768, 1440, 1728]) {
    await page.setViewportSize({ width, height: 844 });
    const geometry = () => page.evaluate(() => {
      const box = (el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
      };
      return {
        scrollX, scrollY,
        layout: Array.from(document.querySelectorAll('[role="tab"], .panels, .back, aside, .suppress button'), box),
        height: document.querySelector(".panels").offsetHeight,
      };
    });
    const style = await page.addStyleTag({ content: "#panel-Fix { min-height: 570px }" });
    const initial = await geometry();
    assert.equal(initial.height, 570 + (width < 640 ? 16 : 24));
    for (const name of ["Steps", "Code", "Fix", "Evidence"]) {
      const tab = page.getByRole("tab", { name });
      await tab.click();
      await page.getByRole("tabpanel", { name }).waitFor();
      assert.equal(await tab.getAttribute("aria-selected"), "true");
      assert.deepEqual(await geometry(), initial);
    }
    await style.evaluate(el => el.remove());
  }
});

test("mobile selection preserves the other strands and wraps the entire export", async (t) => {
  const page = await open(t, "/", { viewport: { width: 390, height: 844 }, hasTouch: true });
  const inventory = page.locator(".inventory");
  await inventory.scrollIntoViewIfNeeded();
  const other = inventory.locator(".strands.compact").last();
  const lines = await other.elementHandle();
  const previous = await other.innerHTML();
  for (const i of [0, 1]) {
    await inventory.locator(".algorithm button").nth(i).tap();
    assert.ok(await lines.evaluate((el) => el.isConnected));
    assert.equal(await other.innerHTML(), previous);
    assert.equal(await inventory.locator(".compact .strand-cover").count(), 0);
  }
  await inventory.getByText("Export CBOM").tap();
  assert.ok(await page.locator("dialog pre").evaluate((el) => el.scrollWidth <= el.clientWidth));
});

test("mobile navigation dismisses without cutting off the exit transition", async (t) => {
  const page = await open(t, "/", { viewport: { width: 390, height: 844 } });
  const toggle = page.getByRole("button", { name: "Navigation" });
  await toggle.click();
  const menu = page.locator(".menu nav");
  await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await toggle.click();
  assert.ok(await menu.evaluate((el) =>
    el.inert && el.getAnimations().some((a) => a.transitionProperty === "opacity"),
  ));
  await menu.waitFor({ state: "hidden" });
});

test("switching to an empty demo filter keeps the controls stationary", async t => {
  const page = await open(t, "/preview", { viewport: { width: 390, height: 844 } });
  await page.waitForLoadState("networkidle");
  const running = page.getByRole("button", { name: /^Running/ });
  await running.evaluate(el => el.scrollIntoView({ block: "start" }));
  const before = await running.boundingBox();
  await running.click();
  await page.getByRole("button", { name: "Clear filter" }).waitFor();
  assert.deepEqual(await running.boundingBox(), before);
});
