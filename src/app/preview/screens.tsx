import { ChevronRight } from "lucide-react";
import { agentLabel, verificationLabel, findingsBySeverity, openFindings, categories, repository, reviewHref, severities, type Review } from "./reviews";
import { Status, Counts } from "./review-views";
import { Environment, Retention } from "./settings";
import { Timezone, type Preferences } from "./simulation";

export const cleanFilters = { hidden: false, severity: "", category: "", query: "" };
type Filters = typeof cleanFilters;

export function Findings({ items, suppressed, filters, change }: {
  items: Review[]; suppressed: string[]; filters: Filters; change: (filters: Filters) => void;
}) {
  const { hidden, severity, category, query } = filters;
  const all = findingsBySeverity(items);
  const rows = all.filter(({ item, review }) =>
    suppressed.includes(item.id) === hidden && (!severity || severity === item.severity) &&
    (!category || item.category === category) &&
    [item.file, item.title, review.name, review.branch, item.source].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <h1 tabIndex={-1}>Findings</h1>
    <p className="lead">{hidden ? "Findings you hid as false positives." : "Open findings across your reviews."}</p>
    <div className="split">
      <div className="segments" role="group" aria-label="Finding status">
        {["Open", "Suppressed"].map(label => <button key={label} aria-pressed={hidden === (label === "Suppressed")}
          onClick={() => change({ ...filters, hidden: label === "Suppressed" })}>{label}
          <span>{all.filter(({ item }) => suppressed.includes(item.id) === (label === "Suppressed")).length}</span>
        </button>)}
      </div>
      <span role="status">{rows.length} {rows.length === 1 ? "finding" : "findings"}</span>
    </div>
    <div className="inventory-filters">
      <label>Search<input type="search" placeholder="Title, file or branch" value={query}
        onChange={e => change({ ...filters, query: e.target.value })} /></label>
      <label>Severity<select value={severity} onChange={e => change({ ...filters, severity: e.target.value })}>
        <option value="">All</option>{severities.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>Category<select value={category} onChange={e => change({ ...filters, category: e.target.value })}>
        <option value="">All</option>{categories.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <button className="button" onClick={() => change({ ...cleanFilters, hidden })}>Clear filters</button>
    </div>
    <div className="finding-list">
      <div className="finding-row labels"><span>Severity</span><span>Finding</span><span className="wide">Agents</span><span className="wide">Verification</span><span>Verification and source</span></div>
      {rows.map(({ item, review }) => <a key={review.id + item.id} id={`row-${review.id}-${item.id}`}
        className="finding-row action" href={`/preview?view=findings&review=${review.id}&finding=${item.id}`}>
        <span className="severity" data-tone={item.severity}>{item.severity}</span>
        <b>{item.title}</b><span className="verification" data-confirmed={!hidden && verificationLabel(item) === "Reproduced"}><span>{hidden ? "Suppressed" : verificationLabel(item)}</span><span className="agent">{agentLabel(item)}</span></span>
        <code className="meta"><span>{review.branch}</span><span>{item.file}</span></code><ChevronRight size={14} />
      </a>)}
      {!rows.length && <p>{query || category || severity ? "No findings match these filters." : hidden ? "No suppressed findings." : "No open findings."}</p>}
    </div>
  </>;
}

export function History({ items, restore, archived, setArchived, suppressed }: {
  suppressed: string[];
  items: Review[]; restore: (review: Review) => void;
  archived: boolean; setArchived: (value: boolean) => void;
}) {
  const rows = items.filter(item => Boolean(item.archived) === archived)
    .map(item => ({ ...item, findings: openFindings(item, suppressed) }));
  return <>
    <h1 tabIndex={-1}>Scan history</h1>
    <p className="lead">{archived ? "Runs from archived reviews." : "Scans from active reviews."}</p>
    <div className="split">
      <div className="segments" role="group" aria-label="Scan history">
        <button aria-pressed={!archived} onClick={() => setArchived(false)}>Active</button>
        <button aria-pressed={archived} onClick={() => setArchived(true)}>Archived</button>
      </div>
      <span>{rows.length} {rows.length === 1 ? "run" : "runs"}</span>
    </div>
    <div className="history-list">
      {rows.length > 0 && !archived && <div className="history-labels labels" aria-hidden="true">
        <span>Run</span><span>Status</span><span>Findings</span><span>Started</span>
      </div>}
      {rows.map(item => <div className="split" key={item.id}>
        <a id={`row-${item.id}`} href={reviewHref(item, true)} className="history-row action">
          <span><b>{item.name}</b><code className="meta"><span>{item.branch}</span></code></span>
          <Status review={item} />
          <span className="counts">{item.status === "Completed" && <>
            <span>{item.findings.length} {item.findings.length === 1 ? "finding" : "findings"}</span>
            {!!item.findings.length && <Counts findings={item.findings} />}
          </>}</span>
          <span className="date">{item.date}</span>
        </a>
        {archived && <button className="button" onClick={() => restore(item)}>Restore</button>}
      </div>)}
      {!rows.length && <p>{archived ? "No archived scans yet" : "No active scans yet"}</p>}
    </div>
  </>;
}

export function Settings({ value, change }: { value: Preferences; change: (next: Preferences) => void }) {
  function toggle(key: Exclude<keyof Preferences, "checks" | "timezone" | "variables">, label: string) {
    return <label className="split">{label}<input type="checkbox" role="switch" checked={value[key]}
      onChange={e => change({ ...value, [key]: e.target.checked })} /></label>;
  }
  const sections = [
    ["Automation", "Review pull requests and send notifications.", <>
      {toggle("automatic", `Auto-review ${repository}`)}
      {toggle("own", "Only pull requests I open")}
      {toggle("debounce", "Wait for pushes to stop before scanning")}
      {toggle("notify", "Email on scan completion")}
    </>],
    ["Environment variables", "Use placeholder values only. Do not enter real credentials.", <><Timezone value={value.timezone} change={timezone => change({ ...value, timezone })} /><Environment entries={value.variables} change={variables => change({ ...value, variables })} /></>],
    ["Scanning", "New scans use the checks you select here.", <>
      {categories.map(name => {
        const checked = value.checks.includes(name);
        return <label className="split" key={name}>{name}<input type="checkbox" role="switch" checked={checked}
          disabled={checked && value.checks.length === 1}
          onChange={() => change({ ...value, checks: checked ? value.checks.filter(check => check !== name) : [...value.checks, name] })} /></label>;
      })}
    </>],
    ["Agents", "AI agents and MCP clients.", toggle("agents", "Agent access")],
    ["Data and privacy", "This demo sends no email or analytics.", toggle("analytics", "Usage analytics")],
    ["Retention schedule", "How long Infiniview keeps each record.", <Retention key="retention" />],
    ["Account", "Plan and billing", <div className="split" key="plan">Guest<span>Early Access</span></div>],
  ] as const;
  return <>
    <h1 tabIndex={-1}>Settings</h1>
    <div className="preferences">
      {sections.map(([name, description, controls]) => <section key={name}>
        <div><h2>{name}</h2><p className="lead">{description}</p></div>
        <div>{controls}</div>
      </section>)}
    </div>
  </>;
}
