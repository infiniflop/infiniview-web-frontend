import type { NextConfig } from "next";

const securityHeaders = [
  ...(process.env.VERCEL_ENV === "preview" ? [{ key: "X-Robots-Tag", value: "noindex" }] : []),
  {
    key: "Content-Security-Policy",
    value:
      "base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'self' https://infiniview.dev https://*.infiniview.dev",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
  },
  async rewrites() {
    return [{ source: "/index.md", destination: "/home.md" }];
  },
  async headers() {
    const discovery = [
      '</.well-known/api-catalog>; rel="api-catalog"',
      '</llms.txt>; rel="describedby"; type="text/plain"',
      '</auth.md>; rel="help"; type="text/markdown"',
    ];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/:page.md", headers: [{ key: "Content-Type", value: "text/markdown; charset=utf-8" }] },
      { source: "/.well-known/api-catalog", headers: [
        { key: "Content-Type", value: 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"' },
      ] },
      ...["/", "/home", "/pricing", "/preview"].map(source => ({
        source,
        headers: [{ key: "Link", value: [
          ...discovery,
          `<${source === "/" ? "/index" : source}.md>; rel="alternate"; type="text/markdown"`,
        ].join(", ") }],
      })),
    ];
  },
};

export default nextConfig;
