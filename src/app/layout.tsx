import { ProductAnalytics } from "./product-analytics";
import { description, icons, logo, themeColor } from "@/lib/site/metadata";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import "./(site)/skylight.css";
import { headers } from "next/headers";
import { Navigation, SiteAnalytics } from "@/components/site/navigation";
import { jsonLd } from "@/lib/site/jsonld";
import { SITE_URL } from "@/lib/site/url";

const GeistSans = localFont({
  src: "../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  adjustFontFallback: false,
});

export const viewport = { themeColor, colorScheme: "light" };
export const metadata: Metadata = { applicationName: "Infiniview", metadataBase: new URL(SITE_URL), icons };

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Infiniview",
      url: SITE_URL,
      logo,
      email: "hello@infiniflop.com",
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Infiniview",
      url: SITE_URL,
      description,
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "Infiniview",
      applicationCategory: "DeveloperApplication",
      publisher: { "@id": `${SITE_URL}/#organization` },
      featureList: ["Sandbox testing by default on eligible pull requests", "Source-only reviews", "Web app and API testing", "Active security and stress testing with owner consent", "Post-quantum readiness score", "Post-quantum migration planning", "CycloneDX export on paid plans"],
      softwareHelp: "https://docs.infiniview.dev/",
      screenshot: SITE_URL + "/share/preview.jpg",
      offers: { "@type": "Offer", name: "Early Access", price: "0", priceCurrency: "USD", url: SITE_URL + "/pricing" },
      potentialAction: { "@type": "ViewAction", name: "Try the demo", target: SITE_URL + "/preview" },
      operatingSystem: "Web",
      url: SITE_URL,
      description,
    },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" data-theme="light">
      <head>
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
        />
      </head>
      <body className={`${GeistSans.variable} ${GeistMono.variable}`}>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <Navigation />
        {children}
        {/* the script lives at /_vercel/insights, which only exists on Vercel: elsewhere it would 404 */}
        {process.env.VERCEL ? <SiteAnalytics /> : null}
        <ProductAnalytics />
      </body>
    </html>
  );
}
