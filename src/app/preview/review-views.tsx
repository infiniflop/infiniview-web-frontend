import { CryptoInventory } from "./crypto-inventory";
import { ChevronRight, Ellipsis, GitBranch } from "lucide-react";
import { useState } from "react";
import { categories, repository, reviewHref, severities, type Finding, type Review } from "./reviews";

export function Status({ review }: { review: Review }) {
  return <span className="status" data-state={review.status}>{review.status}</span>;
}

function severityCounts(findings: Finding[]) {
  return severities.map(severity => ({
    severity,
    count: findings.filter(item => item.severity === severity).length,
  })).filter(item => item.count > 0);
}

function Counts({ findings }: { findings: Finding[] }) {
  if (!findings.length) return <span>No findings</span>;
  return severityCounts(findings).map(({ severity, count }) => (
    <span className="severity" data-tone={severity} key={severity}>{count} {severity.toLowerCase()}</span>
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
  if (filter === "Did not finish") return review.status === "Stopped";
  return review.status === filter;
}

export function Reviews({ items, suppressed, filter, setFilter, actions }: {
  items: Review[];
  suppressed: string[];
  filter: string;
  setFilter: (value: string) => void;
} & Actions) {
  const visible = items.filter(item => matches(item, filter));
  const open = (item: Review) => item.status === "Completed" ? item.findings.filter(f => !suppressed.includes(f.id)) : [];
  const high = new Set(items.flatMap(open).filter(item => item.severity === "High").map(item => item.id)).size;
  return (
    <>
      <div className="overview">
        <div>
          <h1 tabIndex={-1}>Reviews</h1>
          <p>{items.length} {items.length === 1 ? "review" : "reviews"} in {repository}.</p>
        </div>
        <div className="stats">
          <div><strong>{items.length}</strong>scan runs</div>
          <div>
            <strong>{high}</strong>unique critical and high {high === 1 ? "finding" : "findings"}
            <span>each counted once across your active reviews</span>
          </div>
        </div>
      </div>
      <div className="filters">
        <div className="segments" role="group" aria-label="Filter reviews by status">
          {filters.map(label => {
            const count = items.filter(item => matches(item, label)).length;
            return (
              <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
                {label}{label !== "All" && count > 0 && <span>{count}</span>}
              </button>
            );
          })}
        </div>
        <label>Status
          <select value={filter} onChange={event => setFilter(event.target.value)}>
            {filters.map(label => (
              <option key={label} value={label}>
                {label}{label !== "All" && ` (${items.filter(item => matches(item, label)).length})`}
              </option>
            ))}
          </select>
        </label>
        {filter !== "All" && <span role="status">{visible.length} of {items.length} reviews</span>}
      </div>
      <div className="review-list">
        <div className="review-grid labels" aria-hidden="true">
          <span>Repository</span><span>Last scan</span><span>Findings</span><span>Updated</span>
        </div>
        {visible.map(review => (
          <div key={review.id} className="review-row action">
            <a className="review-grid" id={`row-${review.id}`} href={reviewHref(review)}
              aria-label={`Open review ${review.name}`}>
              <span className="identity">
                <b>{review.name}</b>
                <span><code><GitBranch size={12} />{review.branch}</code><code>{repository}</code></span>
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

export function ReviewDetail({ review, suppressed, actions, history }: {
  history: boolean;
  review: Review;
  suppressed: string[];
} & Actions) {
  const [category, setCategory] = useState("All");
  const findings = review.findings.filter(item => !suppressed.includes(item.id));
  const hidden = review.findings.length - findings.length;
  const visible = review.findings.filter(item => category === "All" || item.category === category);

  return (
    <>
      <nav className="crumb" aria-label="Breadcrumb">
        <a data-back href={history ? "/preview?view=history" : "/preview"}>{history ? "History" : "Reviews"}</a><ChevronRight size={13} />
        <span aria-current="page">{review.name}</span>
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
      <section className="scans">
        <h2>Scans</h2>
        <div className="scan-row">
          <Status review={review} />
          <span>{review.date}{!review.started && ", 2026"}</span>
          {review.status === "Completed" && <span>{findings.length} {findings.length === 1 ? "finding" : "findings"}</span>}
        </div>
      </section>
      <section className="summary">
        {findings.length > 0 && (
          <>
            <h2><strong>{findings.length}</strong> {findings.length === 1 ? "finding" : "findings"}</h2>
            <div className="distribution" aria-hidden="true">
              {severityCounts(findings).map(({ severity, count }) => (
                <span key={severity} data-tone={severity} style={{ flex: count }} />
              ))}
            </div>
            <div className="counts"><Counts findings={findings} /></div>
          </>
        )}
        <p>{review.summary}</p>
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
                <span>Severity</span><span>Finding</span><span>Verification and source</span>
              </div>
            ) : <p>No findings of this kind.</p>}
            {visible.map(item => (
              <a key={item.id} id={`row-${review.id}-${item.id}`} className="finding-row action" data-suppressed={suppressed.includes(item.id)}
                href={`/preview?review=${review.id}&finding=${item.id}${history ? "&view=history" : ""}`} aria-label={`Open finding ${item.title}`}>
                <span className="severity" data-tone={item.severity}>{item.severity}</span>
                <b>{item.title}</b>
                <span className="verification">
                  <span>{suppressed.includes(item.id) ? "Suppressed" : item.category === "Interaction testing" || item.source === "Permissions test" ? "Reproduced" : "Not runtime-tested"}</span>
                  <span>{item.source}</span>
                </span>
                <code>{item.file}</code>
                <ChevronRight size={14} />
              </a>
            ))}
          </div>
        </>
      )}
      {review.findings.some(item => item.id === "format") && <CryptoInventory />}
    </>
  );
}
