import Link from "next/link";

export const metadata = {
  title: "Page not found | Infiniview",
  description: "This page could not be found. Return to Infiniview.",
};

export default function NotFound() {
  return (
    <main id="main" className="wrap section">
      <h1>Page not found</h1>
      <Link href="/">Back to Infiniview</Link>
    </main>
  );
}
