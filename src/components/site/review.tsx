"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CircleCheck, GitPullRequest, FileCode2, Layers } from "lucide-react";
import { review as r, dollars, views, detailUrl, type View } from "@/lib/site/review";

export function Repository() {
  return (
    <div className="repo">
      <GitPullRequest size={17} />
      {r.repo}
      <span>#{r.number}</span>
    </div>
  );
}
export function Ledger() {
  return (
    <table className="ledger" aria-label="Refund ledger">
      <thead>
        <tr>
          <th scope="col">Refund ID</th>
          <th scope="col">Charge</th>
          <th scope="col">Credit</th>
        </tr>
      </thead>
      <tbody>
        {r.entries.map((id) => (
          <tr key={id}>
            <th scope="row">{id}</th>
            <td>{r.charge}</td>
            <td>{dollars(r.amount)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan={2}>Total credited</th>
          <td>{dollars(r.entries.length * r.amount)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function Finding({ detail, initial = "Evidence" }: { detail?: boolean; initial?: View }) {
  const [local, setLocal] = useState<View>(initial);
  const view = detail ? initial : local;
  return (
    <article className="frame">
      <div className="sheet">
        <div className="strip">
          <Repository />
          <small>Sample review</small>
        </div>
        <div className="finding">
          <div className="statusline">
            <span className="confirmed">
              <CircleCheck size={15} />
              Confirmed
            </span>
            <span>High severity</span>
          </div>
          <h3>{r.finding}</h3>
          <code>
            <FileCode2 size={15} />
            {r.file}:{r.line}
          </code>
          <div className="tabs" aria-label="Finding details" role="group">
            {views.map((v) =>
              detail ? (
                <Link
                  key={v}
                  scroll={false}
                  aria-current={view === v ? "page" : undefined}
                  href={detailUrl(v)}
                >
                  {v}
                </Link>
              ) : (
                <Link
                  key={v}
                  href={detailUrl(v)}
                  aria-current={v === view ? "true" : undefined}
                  onNavigate={(event) => {
                    event.preventDefault();
                    setLocal(v);
                  }}
                >
                  {v}
                </Link>
              ),
            )}
          </div>
          <div key={view} className="panel">
            {view === "Evidence" ? (
              <>
                <Ledger />
                {detail && (
                  <section className="timeline">
                    <h4>Evidence timeline</h4>
                    <ol>
                      <li>
                        Charge <b>{r.charge}</b> settled for {dollars(r.amount)}.
                      </li>
                      <li>
                        The first refund created ledger entry <b>{r.entries[0]}</b>.
                      </li>
                      <li>Retries added {r.entries.length - 1} more credits to the same charge.</li>
                    </ol>
                    <p>The sandbox ledger contains fictional payment records.</p>
                  </section>
                )}
              </>
            ) : view === "Impact" ? (
              <>
                <strong>{dollars((r.entries.length - 1) * r.amount)} in excess credit</strong>
                <p>
                  The customer paid {dollars(r.amount)}. The ledger shows five separate credits against
                  the same charge. Only the first belongs there.
                </p>
              </>
            ) : (
              <>
                <strong>Record each refund once.</strong>
                <p>
                  Give the refund a stable idempotency key. Save the result atomically and return it on
                  retries.
                </p>
                <p>
                  Verify the fix by checking that a retry returns the original refund ID and leaves the
                  balance unchanged.
                </p>
              </>
            )}
          </div>
        </div>
        <Link className="strip bottom" href={detail ? "/preview#summary" : detailUrl(view)}>
          <Layers size={16} />
          {detail ? "Back to sample review" : "Open finding in preview"}
          <ArrowUpRight size={17} />
        </Link>
      </div>
    </article>
  );
}
