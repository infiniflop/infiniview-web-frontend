import { CalendarFrame } from "./evidence";
import { useState } from "react";
import { ArrowLeft, Check, GitBranch } from "lucide-react";
import { bySeverity, openFindings, hasVerifiedProof, verificationLabel, categories, repository, reviews, type Review } from "./reviews";

export const defaults = {
  automatic: false, own: true, debounce: true, notify: false, analytics: false, agents: false,
  variables: [] as { key: string; sensitive: boolean }[], timezone: "UTC", checks: [...categories],
};
export type Preferences = typeof defaults;
export type Scan = { branch: string; paths: string[]; timezone: string };

export const stages = ["Setup", "Index", "Scanning", "Analysis", "Review", "Testing", "Report", "Complete"];

export function makeRun(id: string, config: Scan, settings: Preferences, source?: Review): Review {
  const { branch, paths } = config;
  const template = reviews.find(item => item.branch === branch);
  const candidates = template?.findings ?? (branch === "main"
    ? [...reviews[2].findings, ...reviews[3].findings]
    : reviews[0].findings);
  const findings = candidates.filter(item => {
    const file = item.file.split(":")[0];
    return settings.checks.includes(item.category) &&
      (!paths.length || paths.some(path => file === path || file.startsWith(path + "/")));
  });
  return {
    id, branch, paths, findings, manual: true, stage: 0, started: Date.now(),
    name: source?.name ?? `Calendar on ${branch}`,
    date: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    status: "Running",
    summary: findings.length
      ? findings.toSorted(bySeverity).map(f => f.title + ".").join(" ")
      : "No findings matched the selected paths and checks.",
  };
}

export function NewReview({ settings, start, close }: {
  settings: Preferences; start: (config: Scan) => void; close: () => void;
}) {
  const [chosen, choose] = useState(false);
  const [query, search] = useState("");
  const [scope, setScope] = useState("");
  const [timezone, setZone] = useState(settings.timezone);
  const paths = scope.split("\n").map(line => line.trim().replace(/\/$/, "")).filter(Boolean);
  const invalid = paths.some(path => !/^src(\/[\w.-]+)*$/.test(path) || path.includes(".."));
  if (!chosen) return (
    <div className="picker">
      <p>Repository</p>
      <input type="search" aria-label="Search repositories" placeholder="Search repositories" value={query} onChange={e => search(e.target.value)} />
      {repository.includes(query.trim().toLowerCase())
        ? <button className="action" onClick={() => choose(true)}>{repository}<code><GitBranch size={13} /> main</code></button>
        : <p>No repositories match your search.</p>}
    </div>
  );
  return (
    <form className="picker" onKeyDown={event => {
      if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
    }} onSubmit={e => {
      e.preventDefault();
      const branch = String(new FormData(e.currentTarget).get("branch")).trim() || "main";
      if (!invalid) start({ branch, paths, timezone });
    }}>
      <div className="split"><b>{repository}</b><button type="button" className="button" onClick={() => choose(false)}>Change</button></div>
      <label>Branch<input name="branch" list="branches" maxLength={64} defaultValue="main" placeholder="main" /></label>
      <datalist id="branches">{reviews.map(item => <option key={item.id} value={item.branch} />)}</datalist>
      <details>
        <summary>Options <span>{paths.length ? `Partial scope: ${paths.length} ${paths.length === 1 ? "path" : "paths"}` : "Full repository"}</span></summary>
        <label>Scan only these paths
          <textarea rows={3} placeholder={"src/calendar\nsrc/api"} value={scope} onChange={e => setScope(e.target.value)} />
        </label>
        <p>Enter one path per line or leave blank to scan everything.</p>
        <b>Environment variables</b>
        {settings.variables.map(variable => <code key={variable.key}>{variable.key}</code>)}
        <Timezone value={timezone} change={setZone} />
        <p>The calendar time zone also applies to future scans.</p>
      </details>
      {invalid && <p role="alert">Use paths under src, such as src/calendar.</p>}
      <div className="dialog-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button className="primary button" disabled={invalid}>Start scan</button>
      </div>
    </form>
  );
}

export function Timezone({ value, change }: { value: string; change: (zone: string) => void }) {
  return <label>CALENDAR_TZ
    <select value={value} onChange={e => change(e.target.value)}>
      {["UTC", "America/Chicago", "Europe/London", "Asia/Tokyo"].map(zone => <option key={zone}>{zone}</option>)}
    </select>
  </label>;
}

export function LiveRun({ run, stop, history, suppressed }: {
  run: Review; stop: () => void; history: boolean; suppressed: string[];
}) {
  const stage = run.stage ?? 0;
  const done = run.status === "Completed";
  const findings = openFindings(run, suppressed).sort((a, b) => Number(a.id === "duplicate") - Number(b.id === "duplicate"));
  const has = (id: string) => findings.some(f => f.id === id);
  const first = findings[0];
  const verified = findings.filter(hasVerifiedProof);
  const rows = done ? findings.toSorted(bySeverity) : findings;
  const log = [
    "Prepared the calendar workspace",
    "Mapped " + (run.paths?.join(", ") || "calendar routes and event handlers"),
    "Started the calendar app on localhost:3000",
    has("organizer") ? "Code review flagged a missing organizer check on PATCH /events/:id."
      : has("reads") ? "Code review flagged repeated reads in availability searches."
      : first ? first.title : "Checked the selected paths for changes.",
    has("moves") ? "Code review shared a possible duplicate write with stress testing."
      : has("format") ? "Inventory found ECDSA in the invitation signer."
      : has("notes") ? "Code review flagged private notes in shared events."
      : "Compared the selected files with the calendar routes.",
    has("organizer") ? "Security confirmed a viewer’s move returned 200 instead of 403."
      : has("reads") ? "Stress testing followed the shared lead and confirmed repeated calendar reads."
      : verified[0]?.title ?? "Finished checking the selected files.",
    [has("duplicate") && "The browser found two copies of Design sync.", has("moves") && "Stress testing confirmed two move records."].filter(Boolean).join(" ")
      || (verified[1]?.title ?? "Collected the evidence for the report."),
    "Saved results to History",
  ];
  const arrival = (index: number) => {
    const id = findings[index].id;
    if (id === "organizer") return 3;
    if (id === "moves") return 4;
    return id === "duplicate" ? 5 : Math.min(6, 3 + index);
  };
  return (
    <section className="live">
      <a className="back" data-back href={history ? "/preview?view=history" : "/preview"}><ArrowLeft size={15} />{history ? "Back to history" : "Back to reviews"}</a>
      <h1 tabIndex={-1}>{run.name}</h1>
      <div className="source"><code>{repository}</code><code><GitBranch size={13} />{run.branch}</code></div>
      <div className="split">
        <h2 role="status">{done ? "Scan complete" : "Scan running"}</h2>
        {done ? <a href={`/preview?review=${run.id}${history ? "&view=history" : ""}`} className="button primary">Open review</a>
          : <button className="button" onClick={stop}>Stop scan</button>}
      </div>
      <div className="stages">{stages.map((label, index) =>
        <span key={label} aria-current={!done && index === stage ? "step" : undefined} data-past={done || index < stage}><Check size={15} />{label}</span>)}</div>
      <div className="live-columns">
        <section><h2>Activity</h2>
          <div role="log">{log.map((line, index) => (
            <p key={index} aria-hidden={stage < index}><Check size={14} />{line}</p>
          ))}</div>
        </section>
        <section>
          {has("duplicate") && <div className="monitor">
            <h2>Browser QA</h2>
            <div aria-hidden={stage < 2} style={{ visibility: stage < 2 ? "hidden" : "visible" }}>
              <CalendarFrame moved={stage >= 5} />
            </div>
          </div>}
          <h2>Findings <span>{findings.filter((_, i) => stage >= arrival(i)).length}</span></h2>
          <div role="log">{rows.map((item, index) => {
            const pending = hasVerifiedProof(item) && stage < 5;
            return <a className="action" key={item.id} inert={pending || stage < arrival(index)} aria-hidden={stage < arrival(index)}
              href={`/preview?review=${run.id}&finding=${item.id}&live=1${history ? "&view=history" : ""}`}>
              <span className="severity" data-tone={item.severity}>{item.severity}</span>
              <span>{item.title}<small>{verificationLabel(item, pending)}</small></span>
            </a>;
          })}
            {!findings.length && <p aria-hidden={!done}>No findings</p>}
          </div>
        </section>
      </div>
    </section>
  );
}
