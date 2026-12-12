import type { Metadata } from "next";
import "@fontsource-variable/mona-sans";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { headers } from "next/headers";
import { Navigation } from "@/components/site/navigation";
import { Analytics } from "@vercel/analytics/next";
import { jsonLd } from "@/lib/site/jsonld";
import { bootScript } from "@/lib/site/theme";

const SITE_URL = "https://infiniview.dev";
const SITE_DESCRIPTION =
  "Review pull requests with Infiniview. See what happened in a running web app, inspect the evidence and decide what to fix.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Infiniview | Catch what the diff can't show.",
    template: "%s | Infiniview",
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: "Infiniview",
    locale: "en_US",
    url: SITE_URL,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    description: SITE_DESCRIPTION,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Infiniview",
      url: SITE_URL,
      email: "hello@infiniflop.com",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Infiniview",
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "Infiniview",
      applicationCategory: "SecurityApplication",
      operatingSystem: "Web",
      url: SITE_URL,
      description: SITE_DESCRIPTION,
    },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: bootScript }} />
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
        />
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <Navigation />
        {children}
        {/* the script lives at /_vercel/insights, which only exists on Vercel: elsewhere it would 404 */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
