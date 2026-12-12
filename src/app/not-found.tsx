import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="wrap section">
      <h1>Page not found</h1>
      <Link href="/">Back to Infiniview</Link>
    </main>
  );
}
