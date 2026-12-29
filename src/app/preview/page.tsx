import { pageMetadata } from "@/lib/site/metadata";
import Link from "next/link";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { Footer } from "@/components/skylight/site-links";
import { Replay } from "@/components/skylight/replay";
import "./preview.css";

const details = [
  {
    name: "Evidence",
    text: "At 00:05, PATCH /events/42 returns 200. At 00:08, the calendar check finds two meetings instead of one.",
  },
  {
    name: "Impact",
    text: "The old time still looks booked on Tuesday 15 September, even after Design sync moves to Wednesday.",
  },
  {
    name: "Remediation",
    text: "Replace the original calendar entry when the move succeeds. Repeat the drag and check that Design sync appears only on Wednesday.",
  },
];

type PreviewProps = {
  searchParams: Promise<{ finding?: string; view?: string }>;
};

const sample = pageMetadata(
  "/preview",
  "Sample pull request review: Calendar bug | Infiniview",
  "Watch a sample browser test reproduce a duplicate meeting after a calendar change. Explore the evidence, user impact and suggested fix without signing in.",
  "Sample review at 00:08. The calendar shows Design sync twice and Infiniview flags the duplicate meeting.",
);

export async function generateMetadata({ searchParams }: PreviewProps) {
  const { finding, view } = await searchParams;
  return finding || view
    ? { ...sample, robots: { index: false, follow: false, noarchive: true, nosnippet: true } }
    : sample;
}

export default async function Preview({ searchParams }: PreviewProps) {
  const { view } = await searchParams;
  const selected = details.find((item) => item.name.toLowerCase() === view) ?? details[0];

  return (
    <>
      <main className="workspace" id="main">
        <section id="summary" tabIndex={-1}>
          <div className="review-title">
            <div>
              <span>Read-only sample review</span>
              <h1>Reschedule Design sync</h1>
            </div>
            <span className="tested"><CircleCheck size={17} />Interaction testing completed</span>
          </div>
          <div className="skylight sample-replay">
            <Replay sample />
          </div>
        </section>
        <section id="findings" tabIndex={-1} aria-labelledby="finding-title">
          <div>
            <h2 id="finding-title">Expected result</h2>
            <p>Design sync should appear once, on Wednesday 16 September from 10 to 11 AM UTC.</p>
          </div>
          <div>
            <div className="tabs" aria-label="Finding details" role="group">
              {details.map((item) => (
                <Link
                  key={item.name}
                  scroll={false}
                  aria-current={selected === item ? "page" : undefined}
                  href={"/preview?view=" + item.name.toLowerCase() + "#findings"}
                >
                  {item.name}
                </Link>
              ))}
            </div>
            <div className="panels">
              {details.map((item) => (
                <p className="panel" key={item.name} aria-hidden={selected !== item}>{item.text}</p>
              ))}
            </div>
          </div>
        </section>
        <a className="back" href="#summary"><ArrowLeft size={17} />Back to sample review</a>
      </main>
      <Footer />
    </>
  );
}
