import Link from "next/link";
import { Footer } from "@/components/skylight/site-links";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/site/metadata";
import styles from "./legal-draft.module.css";

const titles = { "/terms": "Terms of Service", "/privacy": "Privacy Notice" } as const;
type DocumentPath = keyof typeof titles;

export function draftMetadata(path: DocumentPath, description: string) {
  const title = titles[path];
  return {
    ...pageMetadata(path, `${title} for Infiniview early access · Review draft`, description, `${title} · Draft`),
    robots: { index: false, follow: false },
  };
}

export function LegalDraft({ path, children }: { path: DocumentPath; children: ReactNode }) {
  const other = path === "/terms" ? "/privacy" : "/terms";
  return (
    <>
      <main id="main" className={styles.document}>
        <p className={styles.notice}>Draft for review · Not in effect</p>
        <h1>{titles[path]}</h1>
        <p>Infiniview is a code review and testing service under the Infiniflop Labs brand.</p>
        <p>Operator: [confirm legal name and address]<br />Effective date: [pending approval]</p>
        {children}
        <h2>Questions and updates</h2>
        <p>For product support, email <a href="mailto:support@infiniview.dev">support@infiniview.dev</a>. Keep credentials and private source code out of email.</p>
        <p>[Confirm the legal contact and how we will notify users of changes before publication.]</p>
        <nav aria-label="Related pages"><Link prefetch href={other}>{titles[other]}</Link><Link prefetch href="/home">Back to Infiniview</Link></nav>
      </main>
      <Footer />
    </>
  );
}
