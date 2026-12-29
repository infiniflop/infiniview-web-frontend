import { buildInventory } from "@/lib/site/inventory";
import Link from "next/link";
import localFont from "next/font/local";
import { GeistMono } from "geist/font/mono";
import { ArrowUpRight, CirclePlay } from "lucide-react";
import { WaitlistForm } from "@/components/site/waitlist-form";
import { Mark, Arrow } from "@/components/skylight/brand";
import { Motion, Menu, FAQ, Context } from "@/components/skylight/context";
import { Waves } from "@/components/skylight/waves";
import { Replay } from "@/components/skylight/replay";
import { Findings } from "@/components/skylight/findings";
import { Inventory } from "@/components/skylight/inventory";
import "./skylight.css";

// Use the package's variable face with the text and display metrics in skylight.css.
const GeistSans = localFont({
  src: "../../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  adjustFontFallback: false,
});

const docs = process.env.NEXT_PUBLIC_DOCS_URL || "https://docs.infiniview.dev/";

function Brand() {
  return (
    <a className="brand wordmark" href="#main">
      <Mark />
      Infiniview
    </a>
  );
}
const docsLink = (
  <a href={docs}>
    Docs <ArrowUpRight size={16} />
  </a>
);

export default function Home() {
  return (
    <main id="main" className={`skylight ${GeistSans.variable} ${GeistMono.variable}`}>
      <Motion>
        <section className="sunrise relative text-center">
          <Waves />
          <header className="wide relative flex items-center justify-between">
            <Brand />
            <Menu
              access={
                <a className="access" href="#waitlist">
                  Get early access <Arrow small />
                </a>
              }
            >
              <a href="#how-it-works">How it works</a>
              <a href="#post-quantum">Post-quantum</a>
              <Link href="/pricing">Pricing</Link>
              {docsLink}
            </Menu>
          </header>
          <h1 className="relative">See the bug happen.</h1>
          <p className="relative">
            Infiniview runs every pull request in an isolated sandbox where security, <br />
            code review, and stress-test agents share live context before you merge.
          </p>
          <div className="actions relative flex items-center justify-center">
            <a className="primary" href="#waitlist">
              Get early access <Arrow />
            </a>
            <Link href="/preview">
              <CirclePlay size={21} />
              View sample review
            </Link>
          </div>
          <Replay />
        </section>
        <Context />
        <Findings />
        <section id="post-quantum" className="relative text-center" tabIndex={-1}>
          <div className="art" aria-hidden="true" />
          <h2 className="relative">
            Plan your <span className="whitespace-nowrap">post-quantum</span> migration.
          </h2>
          <p className="relative">
            See where your code uses cryptography. Review migration targets <br />
            for each call site and export a CycloneDX inventory.
          </p>
          <Inventory cbom={buildInventory()} />
        </section>
        <section className="questions bound flex justify-between">
          <div>
            <h2>
              Before you <br />
              connect GitHub.
            </h2>
            <a href={docs}>
              Read the docs <ArrowUpRight size={17} />
            </a>
          </div>
          <FAQ />
        </section>
        <section className="shore relative text-center" id="waitlist" tabIndex={-1}>
          <div className="art" aria-hidden="true" />
          <h2 className="relative">See your own code run.</h2>
          <p className="relative">Join the early access list for Infiniview.</p>
          <WaitlistForm id="join" skylight />
          <footer className="wide flex justify-between items-center">
            <div className="flex items-center gap-[13px]">
              <Brand /> by Infiniflop Labs
            </div>
            <nav aria-label="Footer">
              <Link href="/preview">Sample review</Link>
              <Link href="/pricing">Pricing</Link>
              {docsLink}
              <a href="mailto:hello@infiniflop.com">
                Contact <ArrowUpRight size={16} />
              </a>
            </nav>
          </footer>
        </section>
      </Motion>
    </main>
  );
}
