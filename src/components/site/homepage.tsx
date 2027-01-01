import { DASHBOARD_URL } from "@/lib/site/url";
import { description, pageMetadata } from "@/lib/site/metadata";
import { buildInventory } from "@/lib/site/inventory";
import Link from "next/link";
import { ArrowUpRight, CirclePlay } from "lucide-react";
import { connection } from "next/server";
import { readSignupAvailability } from "@/lib/site/signup";
import { Signup } from "./sections";
import { Arrow } from "@/components/skylight/brand";
import { Motion, FAQ, Context } from "@/components/skylight/context";
import { Waves } from "@/components/skylight/waves";
import { Replay } from "@/components/skylight/replay";
import { Findings } from "@/components/skylight/findings";
import { Inventory } from "@/components/skylight/inventory";
import { Header, Footer, docs } from "@/components/skylight/site-links";

export const homeMetadata = pageMetadata(
  "/",
  "Infiniview · Code review and testing for pull requests",
  description,
  "See the bug happen: the calendar shows Design sync twice after a move.",
);

export async function Homepage({ dashboard = false }) {
  await connection();
  const open = !dashboard && await readSignupAvailability();
  return (
    <main id="main" className="skylight">
      <Motion>
        <Header home dashboard={dashboard} />
        <section className="sunrise relative text-center">
          <Waves />
          <h1 className="relative">See the bug happen</h1>
          <p className="relative">
            Infiniview can run your web app in a sandbox on eligible pull requests. <br />
            Code review, security and stress-test agents share what they find as they go.
          </p>
          <div className="actions relative flex items-center justify-center">
            <a className="primary" href={dashboard ? DASHBOARD_URL : "#waitlist"}>
              {dashboard ? "Go to dashboard" : "Get early access"} <Arrow />
            </a>
            <Link prefetch href="/preview">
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
            <div className="flex flex-wrap gap-x-5">
              <a href={docs}>Read the docs <ArrowUpRight size={17} /></a>
              <Link prefetch href="/privacy">Privacy</Link>
            </div>
          </div>
          <FAQ />
        </section>
        <section className="shore relative text-center" id="waitlist" tabIndex={-1}>
          <div className="art" aria-hidden="true" />
          <h2 className="relative">See your own code run</h2>
          <p className="relative">{dashboard ? "Pick up where you left off." : open ? "Free for people 18 or older in the US." : "Free early access by invitation."}</p>
          {dashboard ? (
            <a className="primary relative" href={DASHBOARD_URL}>Go to dashboard <Arrow /></a>
          ) : <Signup open={open} />}
          <Footer home dashboard={dashboard} />
        </section>
      </Motion>
    </main>
  );
}
