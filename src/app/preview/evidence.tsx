import { useState } from "react";
import { History } from "lucide-react";
import type { Finding } from "./reviews";

function InteractionReplay() {
  const [moved, setMoved] = useState(true);
  return <section className="interaction">
    <h2><History size={15} /> Interaction replay</h2>
    <div className="replay-days">
      {["Tue Sep 15", "Wed Sep 16"].map((date, i) => <div key={date}>
        <b>{date}</b>
        <div className="meeting" data-old={!i && moved} style={{ visibility: !i || moved ? "visible" : "hidden" }}>
          Design sync<small>10:00 UTC</small>
        </div>
      </div>)}
    </div>
    <div className="segments" aria-label="Calendar frame" role="group">
      <button aria-pressed={!moved} onClick={() => setMoved(false)}>Before move</button>
      <button aria-pressed={moved} onClick={() => setMoved(true)}>After move</button>
    </div>
    <p>Expected: One meeting on Wednesday.</p>
    <p>Actual: Design sync appears on both days.</p>
  </section>;
}

export function Evidence({ finding }: { finding: Finding }) {
  const [heading, ...rows] = finding.table ?? [];
  return <>
    <div className="trace">
      {finding.evidence.slice(0, finding.id === "duplicate" ? 3 : undefined).map(line => {
        const request = /^(GET|PATCH|POST) /.test(line);
        const response = line.startsWith("Response ");
        return <div key={line} data-response={response}>
          <span aria-hidden="true">{request ? "→" : response ? "←" : ""}</span>
          <code>{line}</code>
        </div>;
      })}
    </div>
    {finding.id === "duplicate" && <InteractionReplay />}
    {heading && <table>
      <thead><tr>{heading.map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row[0]}>{row.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody>
    </table>}
  </>;
}
