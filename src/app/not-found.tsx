import Link from "next/link";

export const metadata = {
  title: "Page not found",
  alternates: null,
  openGraph: { images: [] },
  twitter: { images: [] },
};

export default function NotFound() {
  return (
    <main id="main" className="wrap section">
      <h1>Page not found</h1>
      <Link href="/">Back to Infiniview</Link>
    </main>
  );
}
