import { description, logo, maskable, smallIcon, themeColor } from "@/lib/site/metadata";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Infiniview",
    short_name: "Infiniview",
    description,
    start_url: "/",
    id: "/",
    scope: "/",
    lang: "en",
    display: "browser",
    background_color: themeColor,
    theme_color: themeColor,
    icons: [
      { src: smallIcon, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: logo, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: maskable, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
