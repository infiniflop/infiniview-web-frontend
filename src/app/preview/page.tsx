import { Footer } from "@/components/skylight/site-links";
import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { EvidenceTimeline, Finding, Repository } from "@/components/site/review";
import { review, views, detailUrl } from "@/lib/site/review";

type PreviewProps = {
  searchParams: Promise<{ finding?: string; view?: string }>;
};

export async function generateMetadata({ searchParams }: PreviewProps) {
  const { finding, view } = await searchParams;
  return {
    title: `Sample review | ${review.repo}`,
    description: "Explore a fictional, read-only refund review.",
    robots: finding || view
      ? { index: false, follow: false, noarchive: true, nosnippet: true }
      : { index: true, follow: true },
    alternates: { canonical: "/preview" },
    openGraph: {
      url: "/preview",
      title: "Infiniview sample review",
      description: "A fictional refund review.",
    },
  };
}

export default async function Preview({ searchParams }: PreviewProps) {
  const query = await searchParams;
  const detail = query.finding === review.findingId;
  const view = views.find((v) => v.toLowerCase() === query.view);
  const findingUrl = detailUrl("Evidence") + "#finding";
  return (
    <>
      <main className="wrap workspace" id="main">
        <div className="strip">
          <Link href="/preview#summary">Review #{review.number}</Link>
          <small>Read-only sample</small>
        </div>
        <div className="grid">
          <aside>
            <Repository />
            <h1>{review.title}</h1>
            <code>{review.branch}</code>
            {detail ? (
              <EvidenceTimeline />
            ) : (
              <>
                <h2>Findings (1)</h2>
                <Link className="item" href={findingUrl}>
                  {review.finding}
                  <ArrowRight size={17} />
                </Link>
              </>
            )}
          </aside>
          <div className="work" id={detail ? "finding" : "summary"}>
            {detail ? (
              <Finding view={view} />
            ) : (
              <article className="summary">
                <small>Review summary</small>
                <h2>One confirmed finding</h2>
                <p>
                  The billing page shows a single refund. The sample ledger records five credits for the
                  same charge.
                </p>
                <div className="strip">
                  <span>Code review</span>
                  <span>Completed</span>
                </div>
                <div className="strip">
                  <span>Runtime evidence</span>
                  <span className="confirmed">
                    <CircleCheck size={15} />
                    Confirmed
                  </span>
                </div>
                <div className="strip">
                  <span>Interaction testing</span>
                  <span>Skipped</span>
                </div>
                <p>
                  Coverage is limited to the sampled flow. Browser interactions were outside this review.
                </p>
                <Link className="btn" href={findingUrl}>
                  Inspect finding <ArrowRight size={16} />
                </Link>
              </article>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
