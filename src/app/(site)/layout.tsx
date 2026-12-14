import Link from "next/link";
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <footer className="wrap">
        <strong>Infiniview</strong>
        <Link href="/preview">Sample review</Link>
        <Link href="/pricing">Pricing</Link>
        <a href="https://docs.infiniview.dev/">Docs</a>
        <a href="mailto:hello@infiniflop.com">Contact</a>
      </footer>
    </>
  );
}
