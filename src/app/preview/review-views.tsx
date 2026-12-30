import { stages } from "./simulation";
import { CryptoInventory } from "./crypto-inventory";
import { ArrowLeft, CircleCheck, CircleX, CircleStop, CircleDashed, CodeXml, ShieldCheck, Activity, AppWindow, TriangleAlert, ChevronRight, Ellipsis, GitBranch } from "lucide-react";
import { useState } from "react";
import { agentLabel, bySeverity, openFindings, verificationLabel, categories, repository, reviewHref, severities, type Finding, type Review } from "./reviews";

export function Status({ review }: { review: Review }) {
  const Icon = review.status === "Completed" ? CircleCheck : review.status === "Stopped" ? CircleStop : review.status === "Failed" ? CircleX : CircleDashed;
  return <span className="status" data-state={review.status}><Icon size={17} />{review.status}</span>;
}

function severityCounts(findings: Finding[]) {
  return severities.map(severity => ({
    severity,
    count: findings.filter(item => item.severity === severity).length,
  })).filter(item => item.count > 0);
}

export function Counts({ findings }: { findings: Finding[] }) {
  if (!findings.length) return <span>No findings</span>;
  return severityCounts(findings).map(({ severity, count }) => (
    <span className="severity" data-tone={severity} key={severity}>{count} {severity}</span>
  ));
}

type Actions = { actions: (review: Review) => void };

function ActionButton({ review, actions }: { review: Review } & Actions) {
  return (
    <button className="more" aria-label={`Open actions for ${review.name}`} title="Review actions" onClick={() => actions(review)}>
      <Ellipsis size={14} />
    </button>
  );
}

const filters = ["All", "Done", "Running", "Queued", "Did not finish"];
function matches(review: Review, filter: string) {
  if (filter === "All") return true;
  if (filter === "Done") return review.status === "Completed";
  if (filter === "Did not finish") return review.status === "Stopped" || review.status === "Failed";
  return review.status === filter;
}

export function Reviews({ items, suppressed, filter, setFilter, actions }: {
  items: Review[];
  suppressed: string[];
  filter: string;
  setFilter: (value: string) => void;
} & Actions) {
  const visible = items.filter(item => matches(item, filter));
  const open = (item: Review) => item.status === "Completed" ? openFindings(item, suppressed) : [];
  const findings = items.flatMap(open);
  const high = findings.filter(item => item.severity === "High" || item.severity === "Critical").length;
  return (
    <>
      <div className="overview">
        <h1 tabIndex={-1}>Reviews</h1>
        <div className="stats">
          <p>{items.length} {items.length === 1 ? "review" : "reviews"}</p>
          <div>{findings.length} {findings.length === 1 ? "finding" : "findings"} in completed reviews</div>
          <div><TriangleAlert size={16} /><strong>{high}</strong> critical or high {high === 1 ? "finding" : "findings"}</div>
        </div>
      </div>
      <div className="filters">
        <div className="segments" role="group" aria-label="Filter reviews by status">
          {filters.map(label => {
            const count = items.filter(item => matches(item, label)).length;
            return (
              <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
                {label}<span>{count}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="review-list">
        <div className="review-grid labels" aria-hidden="true">
          <span>Review</span><span>Status</span><span>Findings</span><span>Updated</span>
        </div>
        {visible.map(review => (
          <div key={review.id} className="review-row action">
            <a className="review-grid" id={`row-${review.id}`} href={reviewHref(review)}
              aria-label={`Open review ${review.name}`}>
              <span className="identity">
                <b>{review.name}</b>
                <span><span>{repository}</span><code><GitBranch size={13} />{review.branch}</code></span>
              </span>
              <span className="state">
                <Status review={review} />
                <span className="counts">
                  {review.status === "Completed" && <Counts findings={open(review)} />}
                </span>
              </span>
              <span className="date">{review.date}</span>
            </a>
            <ActionButton review={review} actions={actions} />
          </div>
        ))}
        {!visible.length && (
          <div className="empty">
            <h2>{filter === "All" ? "No active reviews" : "No matching reviews"}</h2>
            {filter === "All" ? <a href="/preview?view=history">See History</a> : <button className="button" onClick={() => setFilter("All")}>Clear filter</button>}
          </div>
        )}
      </div>
    </>
  );
}

export function ReviewDetail({ review, suppressed, actions, history, rerun }: {
  rerun: (item: Review) => void;
  history: boolean;
  review: Review;
  suppressed: string[];
} & Actions) {
  const [category, setCategory] = useState("All");
  const findings = openFindings(review, suppressed);
  const hidden = review.findings.length - findings.length;
  const visible = review.findings.filter(item => category === "All" || item.category === category).sort(bySeverity);

  return (
    <>
      <nav className="crumb" aria-label="Breadcrumb">
        <a data-back href={history ? "/preview?view=history" : "/preview"}><ArrowLeft size={16} />{history ? "History" : "Reviews"}</a>
      </nav>
      <div className="title-line">
        <h1 tabIndex={-1}>{review.name}</h1>
        <ActionButton review={review} actions={actions} />
      </div>
      <div className="source">
        <Status review={review} />
        <code>{repository}</code><code><GitBranch size={13} />{review.branch}</code>
        <span>Last scan started {review.date}</span>
      </div>
      <section className="summary">
        {review.status === "Completed" && <h2><strong>{findings.length}</strong> {findings.length === 1 ? "finding" : "findings"}</h2>}
        {review.status === "Failed" || review.status === "Stopped" ? (
          <>
            <h2>{review.status === "Failed" ? "This scan failed." : "You stopped this scan."}</h2>
            <p>{review.summary}</p>
            {review.manual && <button className="button primary" onClick={() => rerun(review)}>Run again</button>}
            <details>
              <summary>Scan details</summary>
              <p>{review.status === "Failed" ? "No checks ran." : `Last stage: ${stages[review.stage ?? 0]}`}</p>
            </details>
          </>
        ) : review.id === "reschedule" ? (
          <div className="handoff" aria-label="How the agents worked on this review">
            <svg className="branches" viewBox="0 0 84 88" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M1 44H18C40 44 36 22 58 22H82L76 16M82 22L76 28M18 44C40 44 36 66 58 66H82L76 60M82 66L76 72" />
            </svg>
            <div><b><CodeXml />Code review</b>Flagged a missing organizer check and a possible duplicate write.</div>
            <div><b><ShieldCheck />Security</b>A viewer moved the meeting and received a 200 response.</div>
            <div><b><Activity />Stress</b>Concurrent submissions created two move records.</div>
            <span>Independent drag test</span>
            <div><b><AppWindow />Browser QA</b>Dragging Design sync left a copy in the original slot.</div>
          </div>
        ) : <p>{review.summary}</p>}
        {hidden > 0 && <p>{hidden} suppressed</p>}
      </section>
      {review.findings.length > 0 && (
        <>
          <div className="segments kinds" role="group" aria-label="Filter findings by kind">
            {["All", ...categories].map(label => (
              <button key={label} aria-pressed={category === label} onClick={() => setCategory(label)}>
                {label}<span>{findings.filter(item => label === "All" || item.category === label).length}</span>
              </button>
            ))}
          </div>
          <div className="finding-list" onKeyDown={event => {
            if (event.altKey || event.metaKey || event.ctrlKey) return;
            const links = Array.from(event.currentTarget.querySelectorAll("a"));
            const index = links.indexOf(event.target as HTMLAnchorElement);
            const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: links.length - 1 }[event.key];
            if (target !== undefined) {
              event.preventDefault();
              links[target]?.focus();
            }
          }}>
            {visible.length ? (
              <div className="finding-row labels" aria-hidden="true">
                <span>Severity</span><span>Finding</span><span className="wide">Agents</span><span className="wide">Verification</span><span>Verification and source</span>
              </div>
            ) : <p>No findings of this kind.</p>}
            {visible.map(item => (
              <a key={item.id} id={`row-${review.id}-${item.id}`} className="finding-row action" data-suppressed={suppressed.includes(item.id)}
                href={`/preview?review=${review.id}&finding=${item.id}${history ? "&view=history" : ""}`} aria-label={`Open finding ${item.title}`}>
                <span className="severity" data-tone={item.severity}>{item.severity}</span>
                <b>{item.title}</b>
                <span className="verification" data-confirmed={!suppressed.includes(item.id) && verificationLabel(item) === "Reproduced"}>
                  <span>{suppressed.includes(item.id) ? "Suppressed" : verificationLabel(item)}</span>
                  <span className="agent">{agentLabel(item)}</span>
                </span>
                <code>{item.file}</code>
                <ChevronRight size={14} />
              </a>
            ))}
          </div>
        </>
      )}
      {review.findings.some(item => item.source === "Cryptography inventory") && <CryptoInventory />}
    </>
  );
}
