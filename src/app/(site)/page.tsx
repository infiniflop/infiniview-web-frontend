import Link from "next/link";
import { ArrowRight, ArrowUpRight, GitPullRequest, Box, ScanLine } from "lucide-react";
import { Finding } from "@/components/site/review";
import { Plans, Faq, Closing } from "@/components/site/sections";
import { WaitlistForm } from "@/components/site/waitlist-form";
import { review, dollars } from "@/lib/site/review";

const stages = [
  {
    icon: GitPullRequest,
    title: "Choose a change",
    body: "Connect a GitHub repository. Open a pull request or start a review from the app.",
  },
  {
    icon: Box,
    title: "Run the app",
    body: "Infiniview checks the code and starts a supported web app in an isolated sandbox for runtime testing.",
  },
  {
    icon: ScanLine,
    title: "Read the evidence",
    body: "Compare the observed behavior with what you intended. Follow the file reference and verify the fix.",
  },
];
export default function Home() {
  return (
    <main className="wrap" id="main">
      <section className="hero grid">
        <div className="intro">
          <small>Infiniview / Pull request review</small>
          <h1>Catch what the diff can&apos;t show.</h1>
          <p>
            Infiniview reviews your code and runs your web app in a sandbox. See what actually happened
            before you merge.
          </p>
          <WaitlistForm id="hero" />
          <Link className="textlink" href="/preview">
            Explore the sample review <ArrowRight size={16} />
          </Link>
        </div>
        <Finding />
      </section>
      <section className="section grid story">
        <div>
          <small>Sample / PR #{review.number}</small>
          <h2>
            One refund request. <br />
            Five refunds.
          </h2>
          <p>
            A customer asked for $42 back. The billing page showed one confirmation, but retries left
            five credits in the ledger.
          </p>
        </div>
        <div className="trace">
          <strong>{dollars(review.amount)}</strong>
          <div>
            {review.entries.map((id) => (
              <span key={id}>
                {id} <b>+{dollars(review.amount)}</b>
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="section" id="how-it-works">
        <small>How it works</small>
        <h2>From pull request to evidence.</h2>
        <div className="grid stages">
          {stages.map(({ icon: Icon, title, body }, i) => (
            <article key={title}>
              <small>
                0{i + 1}
                <Icon />
              </small>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="grid section inspector" id="findings">
        <div>
          <small>Finding inspector</small>
          <h2>Follow the money.</h2>
          <p>
            Start with the refund IDs. Check the impact on the customer’s balance, then see how to keep a
            retry from creating another credit.
          </p>
        </div>
        <Finding initial="Impact" />
      </section>
      <section className="grid section" id="arsenal">
        <h2>What gets reviewed</h2>
        <div className="answers">
          <h3>Source and configuration</h3>
          <p>
            Code changes, dependencies, exposed secrets and infrastructure configuration, depending on
            the scanners you enable.
          </p>
          <h3>Running application</h3>
          <p>
            Runtime checks observe the app’s responses. Interaction tests can follow browser flows and
            collect evidence of what changed.
          </p>
        </div>
      </section>
      <section className="section" id="coverage">
        <small>Coverage &amp; limitations</small>
        <h2>Check what ran.</h2>
        <dl>
          {[
            ["Confirmed", "A runtime or interaction check captured evidence for this finding."],
            [
              "Limited",
              "Missing configuration, skipped checks or unreachable paths can leave gaps. Static findings alone don’t confirm runtime behavior.",
            ],
            [
              "Blocked",
              "A repository that can’t serve a supported browser-based web app may be blocked. A blocked review gives no assurance.",
            ],
          ].map(([term, text]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <a className="textlink" href="https://docs.infiniview.dev/trust">
          Read the coverage guide <ArrowUpRight size={16} />
        </a>
      </section>
      <section className="section grid">
        <div>
          <small>GitHub + Infiniview</small>
          <h2>Review where you work.</h2>
        </div>
        <div className="answers">
          <h3>On GitHub</h3>
          <p>
            Choose which pull requests trigger a review. Drafts are skipped. Check the result alongside
            the change.
          </p>
          <h3>In the app</h3>
          <p>Open the review to inspect findings, see coverage gaps and read remediation guidance.</p>
          <Link className="textlink" href="/preview">
            Open sample workspace <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <section className="section" id="pricing">
        <small>Pricing</small>
        <h2>Start with early access.</h2>
        <Plans />
      </section>
      <Faq />
      <Closing />
    </main>
  );
}
