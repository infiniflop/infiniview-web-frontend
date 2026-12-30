import Link from "next/link";
import { Footer } from "@/components/skylight/site-links";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/site/metadata";
import styles from "./legal.module.css";

const titles = { "/terms": "Terms of Service", "/privacy": "Privacy Notice" } as const;
type DocumentPath = keyof typeof titles;

export function legalMetadata(path: DocumentPath, description: string) {
  const title = titles[path];
  return pageMetadata(path, `${title} for the Infiniview Early Access Program`, description, title);
}

export function LegalPage({ path, children }: { path: DocumentPath; children: ReactNode }) {
  const other = path === "/terms" ? "/privacy" : "/terms";
  return (
    <>
      <main id="main" className={styles.document}>
        <h1>{titles[path]}</h1>
        <p>Infiniview is a code review and testing service under the Infiniflop Labs brand.</p>
        <p>Operator: Infiniflop Labs<br />Effective date: December 30, 2026</p>
        {children}
        <h2>Questions</h2>
        <p>For support, privacy or legal questions, email <a href="mailto:hello@infiniflop.com">hello@infiniflop.com</a>. Keep credentials and private source code out of email.</p>
        <nav aria-label="Related pages"><Link prefetch href={other}>{titles[other]}</Link><Link prefetch href="/home">Back to Infiniview</Link></nav>
      </main>
      <Footer />
    </>
  );
}
