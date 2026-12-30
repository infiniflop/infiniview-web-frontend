import Link from "next/link";
import { DASHBOARD_URL } from "@/lib/site/url";
import { ArrowUpRight } from "lucide-react";
import { Arrow, Mark } from "./brand";
import { Menu } from "./context";

export const docs = process.env.NEXT_PUBLIC_DOCS_URL || "https://docs.infiniview.dev/";

function Docs() {
  return <a href={docs}>Docs <ArrowUpRight size={16} /></a>;
}

export function Brand({ home = false }: { home?: boolean }) {
  return (
    <a className="brand wordmark" href={home ? "#main" : "/home"}>
      <Mark size={28} />
      Infiniview
    </a>
  );
}

function SiteLinks({ home = false }: { home?: boolean }) {
  return (
    <>
      {home ? (
        <>
          <a href="#how-it-works">How it works</a>
          <a href="#post-quantum">Post-quantum</a>
        </>
      ) : (
        <>
          <Link href="/home#how-it-works">How it works</Link>
          <Link href="/home#post-quantum">Post-quantum</Link>
        </>
      )}
      <Link href="/pricing">Pricing</Link>
      <Docs />
    </>
  );
}

export function Header({ home = false, pricing = false, dashboard = false }) {
  return (
    <header className="wide relative flex items-center justify-between">
      <Brand home={home} />
      <Menu
        access={
          <a className="access" href={dashboard ? DASHBOARD_URL : home || pricing ? "#waitlist" : "/home#waitlist"}>
            {dashboard ? "Go to dashboard" : "Get early access"} <Arrow small />
          </a>
        }
      >
        <SiteLinks home={home} />
      </Menu>
    </header>
  );
}

export function Footer({ home = false, demo = false }: { home?: boolean; demo?: boolean }) {
  return (
    <footer className="wide flex justify-between items-center">
      <div className="flex items-center gap-[13px]">
        <Brand home={home} /> by Infiniflop Labs
      </div>
      <nav aria-label="Footer">
        {!demo && <>
          <Link prefetch={false} href="/preview">Demo</Link>
          <Link href="/pricing">Pricing</Link>
          <Docs />
        </>}
        <Link prefetch={demo ? false : null} href="/terms">Terms</Link>
        <Link prefetch={demo ? false : null} href="/privacy">Privacy</Link>
        <a href="mailto:hello@infiniflop.com">Contact <ArrowUpRight size={16} /></a>
      </nav>
    </footer>
  );
}
