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
  await page.route("**/*", (route) => new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
  const cards = new Map<string, Buffer>();
  for (const [route, name, headline] of [
    ["/", "home", "See the bug happen."],
    ["/pricing", "pricing", "Start with\nearly access."],
    ["/preview", "preview", "Sample review"],
    ["/404", "404", "Page not\nfound."],
  ]) {
    const response = await page.goto(new URL(route, url).href);
    if (response?.status() !== (name === "404" ? 404 : 200)) {
      throw new Error(`Cannot render ${route} (HTTP ${response?.status() ?? "no response"})`);
    }
    // Both calendar cards use the homepage illustration. The workspace has no player.
    if (name === "preview") await page.goto(new URL("/", url).href);
    // Reduced motion pauses the real sample at the first failed check (00:08).
    const replay = name === "home" || name === "preview";
    if (replay) await page.locator('.inspector[data-failed="true"]').waitFor();
    await page.evaluate(({ name, headline, replay }) => {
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
      if (replay) {
        const viewer = document.querySelector(".viewer")!.cloneNode(true) as HTMLElement;
        const screen = viewer.querySelector(".screen")!;
        const result = viewer.querySelector(".inspector > :is(h2,h3)")!;
        const sample = viewer.querySelector(".run-title > span:last-child > span:last-child")!;
        const status = viewer.querySelector(".inspector strong")!;
        const calendar = viewer.querySelector(".calendar")!;
        const transport = viewer.querySelector(".transport")!;
        if (!calendar.querySelector(".duplicate")) throw new Error("Expected a duplicate meeting");
        const label = document.createElement("div");
        label.className = "sample-label";
        label.append(sample, status);
        screen.replaceChildren(label, result, calendar, transport);
        sky.append(viewer);
      }
      document.body.classList.add("skylight");
      document.body.replaceChildren(sky);
    }, { name, headline, replay });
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
      .sunrise:is(.home,.preview) .brand { margin-top:31px; font-size:43px }
      .sunrise:is(.home,.preview) h1 { font-size:62px; margin:16px 0 24px }
      .sunrise.preview h1 { font-size:72px; margin-bottom:14px }
      .sunrise.preview .art { transform:scaleX(-1) }
      .sunrise .viewer { position:relative; width:748px; margin:auto }
      .sunrise .screen { display:flex; flex-direction:column; align-items:stretch }
      .sample-label, .sample-label strong { display:flex; align-items:center; justify-content:center; gap:10px }
      .sample-label { gap:26px; margin-top:18px; font-size:27px; font-weight:520; letter-spacing:-.025em }
      .sample-label strong { color:var(--bad); font-weight:560 }
      .sample-label svg { width:28px; height:28px }
      .screen > :is(h2,h3) { display:block; text-align:center; font:600 51px/1.1 var(--font-geist-sans); color:var(--ink);
        letter-spacing:-.05em; margin:6px 0 20px }
      .sunrise .calendar { flex:none; width:100%; text-align:left; border-top:1px solid var(--rule) }
      .calendar :is(.address,.week), .calendar :is(.lanes,.days) > :not(:nth-child(3),:nth-child(4)) { display:none }
      .calendar :is(.days,.lanes) { grid-template-columns:1fr 1fr; padding-inline:96px }
      .calendar .days { font-size:21px; height:42px }
      .calendar .lanes { height:156px }
      .calendar .lanes > div { background:white; border:0 }
      .calendar .sync { top:52px; height:96px; border-radius:10px; font-size:21px; line-height:1.15;
        gap:6px; padding-left:20px; border-left-width:6px }
      .calendar .sync b { font-size:27px; line-height:1.1; letter-spacing:-.035em }
      .calendar .duplicate { top:22px; height:22px }
      .calendar .duplicate span { font-size:20px; top:-10px }
      .sunrise .transport { height:60px; padding:0 85px }
      .sunrise .transport > div:last-child { display:none }
      .sunrise .transport code { font-size:19px }
    ` });
    // The replacement markup starts three CSS image requests on non-home routes.
    await page.waitForFunction(() => {
      const layers = document.querySelectorAll(".sunrise .art span");
      return layers.length === 3 && Array.from(layers).every(layer => {
        const url = getComputedStyle(layer, "::before").backgroundImage.slice(5, -2);
        return performance.getEntriesByName(url, "resource").length > 0;
      });
    });
    await page.evaluate(() => document.fonts.ready);
    cards.set(name, await page.screenshot({ type: "jpeg", quality: 93 }));
  }
  await mkdir("public/share", { recursive: true });
  for (const [name, bytes] of cards) await writeFile(`public/share/${name}.jpg`, bytes);
} finally {
  await browser.close();
}
