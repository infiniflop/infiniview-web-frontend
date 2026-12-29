import localFont from "next/font/local";
import { pageMetadata } from "@/lib/site/metadata";
import { Workspace } from "./workspace";
import "./preview.css";

const sans = localFont({
  src: "./fonts/mona-sans-latin.woff2",
  variable: "--iv-sans",
  weight: "400 900",
  adjustFontFallback: false,
});
const mono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--iv-mono",
  weight: "400 600",
  adjustFontFallback: false,
});

const sample = pageMetadata(
  "/preview",
  "Explore sample reviews and findings with Infiniview",
  "Browse sample scans of a calendar app. Inspect the evidence behind a duplicate meeting, see its impact and read the suggested fix.",
  "Sample review showing Design sync on both Tuesday and Wednesday after a calendar change.",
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
    <div className={`iv-demo ${sans.variable} ${mono.variable}`}>
      <Workspace />
    </div>
  );
}
