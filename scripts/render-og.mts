// pnpm og --url http://127.0.0.1:3100 (after pnpm build and pnpm start)
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const url = process.argv.includes("--url")
  ? process.argv[process.argv.indexOf("--url") + 1]
  : "http://localhost:3100";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: "reduce",
    bypassCSP: true,
  });
  await page.route("**/*", (route) => route.request().resourceType() === "script" ? route.abort() : route.continue());
  const cards = new Map<string, Buffer>();
  for (const [route, name, headline] of [
    ["/", "home", "See the bug\nhappen."],
    ["/pricing", "pricing", "Start with\nearly access."],
    ["/preview", "preview", "Sample review"],
  ]) {
    const response = await page.goto(new URL(route, url).href);
    if (!response?.ok()) {
      throw new Error(`Cannot render ${route} (HTTP ${response?.status() ?? "no response"})`);
    }
    await page.evaluate(({ name, headline }) => {
      const brand = document.querySelector(".brand");
      const title = document.querySelector("h1");
      if (!brand?.querySelector("svg") || !title) throw new Error("Missing wordmark or heading");
      const sky = document.createElement("div");
      sky.className = "sunrise " + name;
      const art = document.createElement("div");
      art.className = "art";
      art.append(...Array.from({ length: 3 }, () => document.createElement("span")));
      title.innerText = headline;
      sky.append(art, brand, title);
      if (name === "preview") sky.append(document.querySelector(".calendar")!);
      document.body.classList.add("skylight");
      document.body.replaceChildren(sky);
    }, { name, headline });
    await page.addStyleTag({ content: `
      body.skylight { margin:0 }
      .sunrise.pricing .art { transform:scaleX(-1); top:82px }
      .skylight .sunrise { height:630px; padding:0; text-align:center; position:relative }
      .sunrise .art { height:710px; top:25px }
      .sunrise .art::after { display:none }
      .sunrise .art span::before { animation:none }
      .sunrise .brand { position:relative; display:inline-flex; align-items:center; gap:14px;
        margin-top:92px; color:#111315; font:620 48px/1 var(--font-geist-sans); letter-spacing:-.05em }
      .brand svg { width:52px; height:52px }
      .skylight .sunrise h1 { position:relative; margin:48px 0 0; padding:0;
        font:600 100px/.99 var(--font-geist-sans); letter-spacing:-.065em }
      .sunrise.pricing h1 { font-size:94px }
      .sunrise.preview h1 { font-size:82px; margin-top:30px }
      .sunrise.preview .brand { margin-top:65px }
      .sunrise .calendar { position:relative; margin:56px auto 0; width:740px; text-align:left;
        border-radius:18px; overflow:hidden; box-shadow:0 12px 50px #163d4e29; background:white;
        transform:scale(1.18); transform-origin:top }
      .calendar .address { display:none }
    ` });
    await page.evaluate(() => document.fonts.ready);
    cards.set(name, await page.screenshot({ type: "jpeg", quality: 93 }));
  }
  await mkdir("public/share", { recursive: true });
  for (const [name, bytes] of cards) await writeFile(`public/share/${name}.jpg`, bytes);
} finally {
  await browser.close();
}
