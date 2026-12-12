// Structured data helpers. Server-side only: crawlers read the HTML, nothing executes this.

/** Serialise for an inline <script type="application/ld+json">, neutralising "</script>" and "<!--". */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
