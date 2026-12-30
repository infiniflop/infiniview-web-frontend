import { Footer } from "@/components/skylight/site-links";
import { pageMetadata } from "@/lib/site/metadata";
import { Workspace } from "./workspace";
import "./preview.css";

const sample = pageMetadata(
  "/preview",
  "Infiniview demo · Explore a pull request review and scan",
  "Run a simulated scan, replay a calendar bug and compare security and load test evidence. Try Infiniview without signing in or connecting GitHub.",
  "Infiniview demo showing calendar reviews and their findings by severity.",
);

type PreviewProps = {
  searchParams: Promise<{ review?: string; finding?: string; view?: string }>;
};

export async function generateMetadata({ searchParams }: PreviewProps) {
  const { review, finding, view } = await searchParams;
  return review || finding || view
    ? { ...sample, robots: { index: false, follow: false, noarchive: true, nosnippet: true } }
    : sample;
}

export default function Preview() {
  return (
    <>
      <div className="iv-demo">
        <Workspace />
      </div>
      <Footer demo />
    </>
  );
}
