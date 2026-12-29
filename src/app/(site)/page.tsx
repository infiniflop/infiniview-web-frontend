import { buildInventory } from "@/lib/site/inventory";
import Link from "next/link";
import { ArrowUpRight, CirclePlay } from "lucide-react";
import { WaitlistForm } from "@/components/site/waitlist-form";
import { Arrow } from "@/components/skylight/brand";
import { Motion, Menu, FAQ, Context } from "@/components/skylight/context";
import { Waves } from "@/components/skylight/waves";
import { Replay } from "@/components/skylight/replay";
import { Findings } from "@/components/skylight/findings";
import { Inventory } from "@/components/skylight/inventory";
import { Brand, Footer, SiteLinks, docs } from "@/components/skylight/site-links";
import "./skylight.css";

export default function Home() {
  return (
    <main id="main" className="skylight">
      <Motion>
        <section className="sunrise relative text-center">
          <Waves />
          <header className="wide relative flex items-center justify-between">
            <Brand home />
            <Menu
              access={
                <a className="access" href="#waitlist">
                  Get early access <Arrow small />
                </a>
              }
            >
              <SiteLinks home />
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
          <Footer home />
        </section>
      </Motion>
    </main>
  );
}
