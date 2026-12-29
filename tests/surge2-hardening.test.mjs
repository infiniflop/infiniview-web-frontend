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

const evidence = "/preview?finding=duplicate-refunds&view=evidence";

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

test("Inspect finding brings the evidence into view and preserves keyboard navigation", async (t) => {
  const page = await open(t, "/preview", { viewport: { width: 375, height: 568 } });
  await page.getByRole("link", { name: "Inspect finding" }).press("Enter");
  await assertInView(page.getByRole("columnheader", { name: "Refund ID", exact: true }));

  await page.getByRole("link", { name: "Impact" }).press("Enter");
  await assertInView(page.getByText("$168.00 in excess credit"));
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Remediation");
});

test("the finding list opens visible evidence without JavaScript", async (t) => {
  const page = await open(t, "/preview", {
    viewport: { width: 375, height: 568 },
    javaScriptEnabled: false,
  });
  await page.getByRole("link", { name: "Duplicate refunds on retry" }).click();
  await assertInView(page.getByRole("columnheader", { name: "Refund ID", exact: true }));
});

test("Back to sample review brings the summary into view on short screens", async (t) => {
  const page = await open(t, evidence, { viewport: { width: 320, height: 480 } });
  await page.getByRole("link", { name: "Back to sample review" }).press("Enter");
  await assertInView(page.getByText("Review summary"));
});

test("the refund ledger exposes column and row headers, credits and total without JS", async (t) => {
  const page = await open(t, evidence, { javaScriptEnabled: false });
  const ledger = page.getByRole("table", { name: /refund/i });
  assert.deepEqual(await ledger.getByRole("columnheader").allTextContents(), [
    "Refund ID", "Charge", "Credit",
  ]);
  assert.deepEqual(await ledger.getByRole("rowheader").allTextContents(), [
    "rf_801", "rf_802", "rf_803", "rf_804", "rf_805", "Total credited",
  ]);
  const row = ledger.getByRole("row").filter({ hasText: "rf_801" });
  assert.deepEqual(await row.getByRole("cell").allTextContents(), ["ch_42", "$42.00"]);
  const total = ledger.getByRole("row").filter({ hasText: "Total credited" });
  assert.equal(await total.getByRole("cell").innerText(), "$210.00");
  assert.equal(await total.getByRole("cell").evaluate((cell) => getComputedStyle(cell).color), "rgb(163, 61, 40)");
});
