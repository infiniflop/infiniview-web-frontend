import { useState } from "react";
import type { Preferences } from "./simulation";

type Variables = Preferences["variables"];

export function Environment({ entries, change }: { entries: Variables; change: (entries: Variables) => void }) {
  const [editing, edit] = useState(false);
  const [key, setKey] = useState("");
  function close() {
    edit(false);
    setKey("");
  }
  return <div className="environment">
    {entries.map(entry => <div key={entry.key} className="split">
      <code>{entry.key}</code><span>{entry.sensitive ? "Secret" : "Variable"}</span>
      <button onClick={() => { setKey(entry.key); edit(true); }}>Replace</button>
      <button onClick={() => change(entries.filter(row => row.key !== entry.key))}>Remove</button>
    </div>)}
    {editing ? <form onSubmit={event => {
      event.preventDefault();
      // Only the name and classification belong in the simulation.
      const sensitive = new FormData(event.currentTarget).has("secret");
      change([...entries.filter(entry => entry.key !== key), { key, sensitive }]);
      close();
    }}>
      <label>Variable name<input required value={key} onChange={event => setKey(event.target.value)}
        pattern="[A-Za-z_][A-Za-z0-9_]*" maxLength={64} placeholder="CALENDAR_LOCALE" /></label>
      <label>Placeholder value<input type="text" autoComplete="off" required placeholder="en" /></label>
      <label><input type="checkbox" name="secret" defaultChecked={entries.find(entry => entry.key === key)?.sensitive ?? true} /> Secret</label>
      <p>Only names and secret flags stay in this tab. Values are discarded.</p>
      {key === "CALENDAR_TZ" && <p role="alert">Use the time zone selector above.</p>}
      <div className="dialog-actions"><button type="button" onClick={close}>Cancel</button><button className="button primary" disabled={key === "CALENDAR_TZ"}>Save variable</button></div>
    </form> : <button className="button" onClick={() => edit(true)}>Add variable</button>}
  </div>;
}

const periods = [
  ["Account, repositories, scans, findings, feedback and consent", "Until account deletion"],
  ["Scan events and progress telemetry", "180 days"],
  ["Code graphs", "90 days since last use"],
  ["Scan allowance records", "13 months"],
  ["Closed early access invitations", "12 months"],
  ["Usage analytics events", "12 months"],
  ["Operator audit events", "3 years"],
  ["GitHub webhook delivery records", "30 days"],
  ["Support messages", "90 days after closure"],
  ["Privacy request and deletion receipts", "7 years"],
  ["Hosting, workflow and email logs", "At most 30 days"],
  ["Live browser frames and scan sandboxes", "Run only"],
  ["Improvement packages", "Until a verified manual deletion request completes"],
];

export function Retention() {
  return <>
    <table><thead><tr><th>Record</th><th>Kept for</th></tr></thead><tbody>
      {periods.map(([record, period]) => <tr key={record}><td>{record}</td><td>{period}</td></tr>)}
    </tbody></table>
    <p className="lead">Automatic deletion applies only where enabled. External providers control their own retention settings.</p>
  </>;
}
