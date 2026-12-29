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

test("the calendar replay leads to the same finding and preserves keyboard navigation", async (t) => {
  const page = await open(t, "/preview", { viewport: { width: 375, height: 568 } });
  await page.locator(".scrub input").press("End");
  await page.locator(".inspector[data-failed=true]").waitFor();
  assert.equal(await page.getByText("Design sync", { exact: true }).count(), 2);
  await page.getByRole("link", { name: "View finding" }).press("Enter");
  await assertInView(page.locator(".panel:visible"));
  await page.getByRole("link", { name: "Impact" }).press("Enter");
  await assertInView(page.getByText(/old time still looks booked/i));
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Remediation");
});

test("the sample exposes calendar evidence and remediation without JavaScript", async (t) => {
  const page = await open(t, "/preview", {
    javaScriptEnabled: false,
    viewport: { width: 375, height: 568 },
  });
  await page.getByRole("link", { name: "View finding" }).click();
  await assertInView(page.getByText(/PATCH .* returns 200/));
  await page.getByRole("link", { name: "Remediation" }).click();
  await assertInView(page.getByText(/Replace the original calendar entry/));
});

test("Back to sample review brings the summary into view on short screens", async (t) => {
  const page = await open(t, "/preview#findings", { viewport: { width: 320, height: 480 } });
  await page.getByRole("link", { name: "Back to sample review" }).press("Enter");
  await assertInView(page.getByRole("heading", { name: "Reschedule Design sync" }));
});

test("the mobile header uses the same controls and geometry across the site", async (t) => {
  const page = await open(t, "/", { viewport: { width: 390, height: 844 } });
  let home, header;
  for (const path of ["/", "/pricing", "/preview"]) {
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

test("pricing and sample review share navigation and content gutters", async (t) => {
  const page = await open(t, "/pricing", { reducedMotion: "reduce" });
  for (const path of ["/pricing", "/preview"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const width of [390, 768, 1440, 1728]) {
      await page.setViewportSize({ width, height: 900 });
      const left = async (selector) => (await page.locator(selector).boundingBox()).x;
      const nav = await left("header .wordmark");
      const content = width <= 768 ? nav : (width - (path === "/pricing" ? 1056 : 1000)) / 2;
      const gutter = width === 390 ? 20 : Math.max(width * 0.04, (width - 1152) / 2);
      assert.ok(Math.abs(nav - gutter) < 0.02);
      for (const selector of ["footer", "footer .wordmark"]) {
        assert.equal(await left(selector), nav, path + " " + width + " " + selector);
      }
      const sections = path === "/pricing" ? [".plans", "#faq", "#waitlist"] : ["#findings", ".back"];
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

test("sample views reserve the longest answer and keep the Back link and footer stationary", async (t) => {
  const page = await open(t, "/preview");
  for (const width of [390, 768, 1440, 1728]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/preview#findings", { waitUntil: "networkidle" });
    const geometry = () => page.evaluate(() => {
      const box = (el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
      };
      return {
        scrollX, scrollY,
        layout: Array.from(document.querySelectorAll(".tabs a, .panels, .back, footer"), box),
        height: document.querySelector(".panels").offsetHeight,
        tallest: Math.max(...Array.from(document.querySelectorAll(".panel"), (el) => el.offsetHeight)),
      };
    });
    // Make the inactive answer taller than both alternatives, even at desktop widths.
    const style = await page.addStyleTag({ content: ".panels .panel:last-child { min-height: 190px }" });
    const initial = await geometry();
    assert.equal(initial.height, 190);
    for (const index of [1, 2, 0]) {
      const tab = page.locator(".tabs a").nth(index);
      await tab.click();
      await page.locator('.tabs a[aria-current="page"]').filter({ hasText: await tab.innerText() }).waitFor();
      assert.deepEqual(await geometry(), initial);
    }
    await style.evaluate((el) => el.remove());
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
