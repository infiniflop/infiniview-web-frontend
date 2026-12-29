import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site/url";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { lastModified: "2026-12-29", url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { lastModified: "2026-12-29", url: `${SITE_URL}/pricing`, changeFrequency: "monthly", priority: 0.7 },
    { lastModified: "2026-12-29", url: `${SITE_URL}/preview`, changeFrequency: "monthly", priority: 0.8 },
  ];
}
