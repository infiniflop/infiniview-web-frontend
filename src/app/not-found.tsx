import { Footer } from "@/components/skylight/site-links";
import { pageMetadata } from "@/lib/site/metadata";
import Link from "next/link";

export const metadata = pageMetadata(
  "/404",
  "Page not found | Infiniview",
  "This page is missing. Infiniview reviews GitHub pull requests and runs supported apps in isolated sandboxes to check for bugs before you merge.",
  "Infiniview: Page not found, above blue and green waves.",
);

export default function NotFound() {
  return (
    <>
      <main id="main" className="wrap section">
        <h1>Page not found</h1>
        <Link href="/home">Back to Infiniview</Link>
      </main>
      <Footer />
    </>
  );
}
