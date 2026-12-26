import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";
import { chromium } from "playwright";

const app = next({ dev: false, quiet: true });
let server, browser;

before(async () => {
  await app.prepare();
  server = createServer(app.getRequestHandler()).listen(0, "127.0.0.1");
  await once(server, "listening");
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
  await app.close();
});

// Trigger a server error in the home page's refund formatting or the root layout's JSON-LD.
for (const [boundary, target, method, shouldFail] of [
  ["page", Number.prototype, "toFixed", (amount, digits) => amount === 42 && digits === 2],
  ["root layout", JSON, "stringify", (_, data) => data?.["@context"] === "https://schema.org"],
]) {
  test(`Try again recovers from a transient ${boundary} server error`, async (t) => {
    const page = await browser.newPage();
    t.after(() => page.close());
    const original = target[method];
    const fault = t.mock.method(target, method, function (...args) {
      if (shouldFail(this, ...args)) throw new Error("Temporary render failure");
      return Reflect.apply(original, this, args);
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    fault.mock.restore();
    const message = boundary === "page" ? /page hit an unexpected error/ : /Something went wrong/;
    const fallback = page.getByRole("main").filter({ hasText: message });
    await fallback.getByRole("button", { name: "Try again" }).click({ timeout: 5000 });
    await page.getByRole("heading", { name: /Catch what the diff/ }).waitFor({ timeout: 5000 });
  });
}
