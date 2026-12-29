import { description, pageMetadata } from "@/lib/site/metadata";
import { buildInventory } from "@/lib/site/inventory";
import Link from "next/link";
import { ArrowUpRight, CirclePlay } from "lucide-react";
import { WaitlistForm } from "@/components/site/waitlist-form";
import { Arrow } from "@/components/skylight/brand";
import { Motion, FAQ, Context } from "@/components/skylight/context";
import { Waves } from "@/components/skylight/waves";
import { Replay } from "@/components/skylight/replay";
import { Findings } from "@/components/skylight/findings";
import { Inventory } from "@/components/skylight/inventory";
import { Header, Footer, docs } from "@/components/skylight/site-links";

export const metadata = pageMetadata(
  "/",
  "Infiniview · Sandbox testing for GitHub pull requests",
  description,
  "See the bug happen: the calendar shows Design sync twice after a move.",
);

export default function Home() {
  return (
    <main id="main" className="skylight">
      <Motion>
        <section className="sunrise relative text-center">
          <Waves />
          <Header home />
          <h1 className="relative">See the bug happen</h1>
          <p className="relative">
            With runtime checks enabled, Infiniview runs your web app in its own sandbox for a pull request. <br />
            Code review, security and stress-test agents share what they find as they go.
          </p>
          <div className="actions relative flex items-center justify-center">
            <a className="primary" href="#waitlist">
              Get early access <Arrow />
            </a>
            <Link prefetch={false} href="/preview">
              <CirclePlay size={21} />
              Try the demo
            </Link>
          </div>
          <Replay />
        </section>
        <Context />
        <Findings />
        <section id="post-quantum" className="relative text-center" tabIndex={-1}>
          <div className="art" aria-hidden="true" />
          <h2 className="relative">
            Plan your <span className="whitespace-nowrap">post-quantum</span> migration
          </h2>
          <p className="relative">
            Infiniview finds where your code uses algorithms like X25519 and ECDSA <br />
            and suggests post-quantum alternatives.
          </p>
          <Inventory cbom={buildInventory()} />
        </section>
        <section className="questions bound flex justify-between">
          <div>
            <h2>
              Before you <br />
              connect GitHub
            </h2>
            <a href={docs}>
              Read the docs <ArrowUpRight size={17} />
            </a>
          </div>
          <FAQ />
        </section>
        <section className="shore relative text-center" id="waitlist" tabIndex={-1}>
          <div className="art" aria-hidden="true" />
          <h2 className="relative">See your own code run</h2>
          <p className="relative">Early access is free and by invitation.</p>
          <WaitlistForm id="join" />
          <Footer home />
        </section>
      </Motion>
    </main>
  );
}
