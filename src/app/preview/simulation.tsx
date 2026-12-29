import { useState } from "react";
import { Check, GitBranch } from "lucide-react";
import { categories, repository, reviews, type Review } from "./reviews";

export const defaults = {
  automatic: false, own: true, debounce: true, notify: false, analytics: false, agents: false,
  timezone: "UTC", checks: [...categories],
};
export type Preferences = typeof defaults;
export type Scan = { branch: string; paths: string[]; timezone: string };

export const stages = ["Setup", "Graph Build", "Scanning", "Analysis", "Review", "Testing", "Report", "Complete"];

export function makeRun(id: string, config: Scan, settings: Preferences, source?: Review): Review {
  const { branch, paths } = config;
  const template = reviews.find(item => item.branch === branch);
  const candidates = template?.findings ?? reviews.flatMap(item => item.findings);
  const findings = candidates.filter(item => {
    const file = item.file.split(":")[0];
    return settings.checks.includes(item.category) &&
      (!paths.length || paths.some(path => file === path || file.startsWith(path + "/")));
  });
  return {
    id, branch, paths, findings, stage: 0, started: Date.now(),
    name: source?.name ?? template?.name ?? `Calendar on ${branch}`,
    date: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    status: "Running",
    summary: findings.length
      ? `Reviewed ${paths.length ? paths.join(", ") : "the full repository"} with ${settings.checks.join(", ").toLowerCase()} enabled. Calendar time zone: ${config.timezone}.`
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
      <p>Choose a repository.</p>
      <input type="search" aria-label="Search repositories" placeholder="Search repositories" value={query} onChange={e => search(e.target.value)} />
      {repository.includes(query.trim().toLowerCase())
        ? <button className="action" onClick={() => choose(true)}>{repository}<code><GitBranch size={13} /> main</code></button>
        : <p>No matching repositories</p>}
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
        <summary>Options <span>{paths.length ? `Partial scope · ${paths.length} ${paths.length === 1 ? "path" : "paths"}` : "Full repository"}</span></summary>
        <label>Scan only these paths
          <textarea rows={3} placeholder={"src/calendar\nsrc/api"} value={scope} onChange={e => setScope(e.target.value)} />
        </label>
        <p>Enter one path per line or leave blank to scan everything.</p>
        <b>Environment variables</b>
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

export function LiveRun({ run, stop, history }: { run: Review; stop: () => void; history: boolean }) {
  const stage = run.stage ?? 0;
  const done = run.status !== "Running";
  const log = [
    "Prepared the calendar workspace", "Mapped events and invitations", "Loaded the selected checks", "Matched changes to calendar flows",
    "Reviewed the selected files", "Checked calendar behavior", "Collected the evidence",
    "Saved results to History",
  ];
  return (
    <section className="live">
      <a className="back" data-back href={history ? "/preview?view=history" : "/preview"}>{history ? "Back to history" : "Back to reviews"}</a>
      <h1 tabIndex={-1}>{run.name}</h1>
      <div className="source"><code>{repository}</code><code><GitBranch size={13} />{run.branch}</code></div>
      <div className="split">
        <h2 role="status">{done ? "Scan complete" : "Scan running"}</h2>
        {done ? <a href={`/preview?review=${run.id}${history ? "&view=history" : ""}`} className="button primary">Open review</a>
          : <button className="button" onClick={stop}>Stop scan</button>}
      </div>
      <div className="stages">{stages.map((label, index) =>
        <span key={label} aria-current={index === stage ? "step" : undefined} data-past={index <= stage}>{label}</span>)}</div>
      <div className="live-columns">
        <section><h2>Activity</h2>
          <div role="log">{log.map((line, index) => (
            <p key={line} aria-hidden={stage < index}><Check size={14} />{line}</p>
          ))}</div>
        </section>
        <section><h2>Findings</h2>
          <div role="log">{run.findings.map((item, index) => (
            <a className="action" key={item.id} inert={stage < index + 2} aria-hidden={stage < index + 2}
              href={`/preview?review=${run.id}&finding=${item.id}&live=1${history ? "&view=history" : ""}`}>
              <span className="severity" data-tone={item.severity}>{item.severity}</span>{item.title}
            </a>
          ))}
            {!run.findings.length && <p aria-hidden={!done}>No findings</p>}
          </div>
        </section>
      </div>
    </section>
  );
}
