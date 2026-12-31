import Link from "next/link";
import { DASHBOARD_URL } from "@/lib/site/url";
import { ArrowUpRight } from "lucide-react";
import { Arrow, Mark } from "./brand";
import { Menu } from "./context";

export const docs = process.env.NEXT_PUBLIC_DOCS_URL || "https://docs.infiniview.dev/";

function SignIn() {
  return <a href="https://app.infiniview.dev">Sign in</a>;
}

function Docs() {
  return <a href={docs}>Docs <ArrowUpRight size={16} /></a>;
}

export function Brand({ home = false, demo = false }: { home?: boolean; demo?: boolean }) {
  const label = <><Mark size={28} /> Infiniview</>;
  if (home) return <a className="brand wordmark" href="#main">{label}</a>;
  return (
    <Link className="brand wordmark" prefetch={!demo} href="/home">
      {label}
    </Link>
  );
}

function PricingLink({ current }: { current: boolean }) {
  return current ? <a href="#main" aria-current="page">Pricing</a> : <Link prefetch href="/pricing">Pricing</Link>;
}

function SiteLinks({ home, pricing }: { home: boolean; pricing: boolean }) {
  return (
    <>
      {home ? (
        <>
          <a href="#how-it-works">How it works</a>
          <a href="#post-quantum">Post-quantum</a>
        </>
      ) : (
        <>
          <Link prefetch href="/home#how-it-works">How it works</Link>
          <Link prefetch href="/home#post-quantum">Post-quantum</Link>
        </>
      )}
      <PricingLink current={pricing} />
      <Docs />
    </>
  );
}

export function Header({ home = false, pricing = false, dashboard = false }) {
  return (
    <header className="wide marketing-nav flex items-center justify-between">
      <Brand home={home} />
      <Menu
        access={
          dashboard || home || pricing ? (
            <a className="access" href={dashboard ? DASHBOARD_URL : "#waitlist"}>
              {dashboard ? "Go to dashboard" : "Get early access"} <Arrow small />
            </a>
          ) : (
            <Link className="access" prefetch href="/home#waitlist">Get early access <Arrow small /></Link>
          )
        }
      >
        <SiteLinks home={home} pricing={pricing} />
        {!dashboard && <SignIn />}
      </Menu>
    </header>
  );
}

export function Footer({ home = false, demo = false, pricing = false, dashboard = false }: { dashboard?: boolean; home?: boolean; demo?: boolean; pricing?: boolean }) {
  return (
    <footer className="wide flex justify-between items-center">
      <div className="flex items-center gap-[13px]">
        <Brand home={home} demo={demo} /> <span>© {new Date().getUTCFullYear()} Infiniflop Labs</span>
      </div>
      <nav aria-label="Footer">
        {!demo && <>
          <Link prefetch href="/preview">Demo</Link>
          <PricingLink current={pricing} />
          <Docs />
        </>}
        <Link prefetch={!demo} href="/terms">Terms</Link>
        <Link prefetch={!demo} href="/privacy">Privacy</Link>
        <a href="mailto:hello@infiniflop.com">Contact <ArrowUpRight size={16} /></a>
        {!demo && !dashboard && <SignIn />}
      </nav>
    </footer>
  );
}
