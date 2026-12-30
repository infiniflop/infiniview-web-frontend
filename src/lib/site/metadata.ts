import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import { SITE_URL } from "./url";

// Evaluate once per server module, including at prerender time for the manifest.
function asset(file: string) {
  const bytes = readFileSync(`public/${file}`);
  const version = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  return `${SITE_URL}/${file}?v=${version}`;
}

export const icons: Metadata["icons"] = {
  icon: [
    { url: asset("favicon.ico"), sizes: "16x16 32x32 48x48", type: "image/x-icon" },
    { url: asset("icon.svg"), sizes: "any", type: "image/svg+xml" },
    { url: asset("icon1.png"), sizes: "96x96", type: "image/png" },
  ],
  apple: { url: asset("apple-icon.png"), sizes: "180x180", type: "image/png" },
};
export const logo = asset("icon-512.png");
export const smallIcon = asset("icon-192.png");
export const maskable = asset("icon-maskable-512.png");
export const themeColor = "#fcfdfb";
export const description =
  "Infiniview can run your web app in a sandbox on eligible pull requests. See what code review, security and stress tests find.";

const cards = {
  "/404": asset("share/404.jpg"),
  "/": asset("share/home.jpg"),
  "/preview": asset("share/preview.jpg"),
  "/terms": asset("share/terms.jpg"),
  "/privacy": asset("share/privacy.jpg"),
  "/pricing": asset("share/pricing.jpg"),
};

export function pageMetadata(path: keyof typeof cards, title: string, summary: string, alt: string): Metadata {
  const url = SITE_URL + path;
  const image = cards[path];
  const text = { title, description: summary };
  return {
    ...text,
    alternates: path === "/404" ? null : { canonical: url },
    robots: { index: path !== "/404" && process.env.VERCEL_ENV !== "preview", follow: true },
    openGraph: {
      ...text, type: "website", siteName: "Infiniview", locale: "en_US", url,
      images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt }],
    },
    twitter: { ...text, card: "summary_large_image", images: [{ url: image, alt }] },
  };
}
