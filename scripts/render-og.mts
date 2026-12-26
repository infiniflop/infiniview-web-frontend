// Run against a local build with pnpm og --url http://127.0.0.1:3100
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";
const url = process.argv.includes("--url")
  ? process.argv[process.argv.indexOf("--url") + 1]
  : "http://localhost:3100";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    colorScheme: "dark",
    javaScriptEnabled: false,
  });
  const cards = [];
  for (const [route, dir] of [
    ["/", ""],
    ["/pricing", "(site)/pricing/"],
  ]) {
    const response = await page.goto(new URL(route, url).href);
    if (!response?.ok()) {
      throw new Error(`Cannot render ${route} (HTTP ${response?.status() ?? "no response"})`);
    }
    const title = await page.locator("h1").innerText();
    await page.evaluate(async () => {
      const brand = document.querySelector<HTMLElement>(".brand");
      const title = document.querySelector("h1");
      const mark = brand?.firstElementChild;
      if (!brand || !title || !(mark instanceof HTMLElement || mark instanceof SVGElement)) {
        throw new Error("Expected a brand, mark and heading for the social card");
      }
      document.body.replaceChildren(brand, title);
      Object.assign(document.body.style, { padding: "90px", overflow: "hidden" });
      Object.assign(brand.style, { fontSize: "36px", gap: "22px" });
      mark.style.transform = "scale(1.6)";
      Object.assign(title.style, {
        fontSize: "94px",
        maxWidth: "13ch",
        marginTop: "74px",
        lineHeight: "1",
      });
      for (let i = 0; i < 8; i++) {
        const frame = document.createElement("div");
        Object.assign(frame.style, {
          position: "absolute",
          top: 65 + i * 30 + "px",
          left: 810 + i * 30 + "px",
          width: 500 - i * 60 + "px",
          aspectRatio: "1",
          border: "2px solid var(--line)",
          borderRadius: 68 - i * 8 + "px",
          background: i === 7 ? "var(--lime)" : "var(--panel)",
        });
        document.body.append(frame);
      }
      await document.fonts.ready;
    });
    const bytes = await page.screenshot({ type: "jpeg", quality: 95 });
    cards.push({ dir, title, bytes });
  }
  for (const { dir, title, bytes } of cards) {
    for (const type of ["opengraph", "twitter"]) {
      const file = "src/app/" + dir + type + "-image";
      await writeFile(file + ".jpg", bytes);
      await writeFile(file + ".alt.txt", "Infiniview. " + title + "\n");
    }
  }
} finally {
  await browser.close();
}
