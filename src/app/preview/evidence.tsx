import { useEffect, useState } from "react";
import { CalendarDays, Play, Pause, LockKeyhole } from "lucide-react";
import type { Finding } from "./reviews";

export function CalendarFrame({ moved }: { moved: boolean }) {
  return <div className="calendar-frame">
    <div className="address"><LockKeyhole size={14} />localhost:3000/calendar</div>
    <b><CalendarDays size={16} /> September 2026</b>
    <div className="week">
      {["UTC", "Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18"].map(day => <span key={day}>{day}</span>)}
      {["9 AM", "10 AM", "11 AM"].map((time, row) =>
        [time, "", "", "", "", ""].map((label, col) =>
          <div key={time + col}>{label}
            {row === 1 && (col === 2 || (moved && col === 3)) &&
              <div className="meeting">Design sync<small>10:00 UTC</small></div>}
          </div>))}
    </div>
  </div>;
}

function InteractionReplay() {
  const [second, seek] = useState(8);
  const [playing, play] = useState(false);
  useEffect(() => {
    if (!playing || second === 12) return;
    const timer = setTimeout(() => seek(second + 1), 1000);
    return () => clearTimeout(timer);
  }, [playing, second]);
  function jump(value: number) { play(false); seek(value); }
  const active = playing && second < 12;
  const events = [[0, "Open calendar"], [3, "Move Design sync to Wednesday"], [5, "PATCH /events/42"], [6, "Response 200 OK"], [8, "Expected one meeting, found two"]] as const;
  return <section className="interaction" aria-label="Interaction replay">
    <CalendarFrame moved={second >= 8} />
    <div className="playback">
      <button aria-label={active ? "Pause replay" : "Play replay"} onClick={() => {
        if (second === 12) seek(0);
        play(!active);
      }}>{active ? <Pause size={15} /> : <Play size={15} />}</button>
      <code>00:{String(second).padStart(2,"0")}</code>
      <input aria-label="Replay time" type="range" min={0} max={12} value={second} onChange={e => jump(e.target.valueAsNumber)} />
      <code>00:12</code>
    </div>
    {events.map(([at,label],i) => <button key={at} aria-current={second >= at && second < (events[i+1]?.[0] ?? 13) ? "step" : undefined}
      onClick={() => jump(at)}><code>00:0{at}</code><span>{label}</span></button>)}
  </section>;
}

export function hasRecording(finding: Finding) {
  return finding.id === "duplicate";
}

export function Evidence({ finding }: { finding: Finding }) {
  if (hasRecording(finding)) return <InteractionReplay />;
  if (finding.category === "Security") {
    const response = finding.evidence.findIndex(line => line.startsWith("Response "));
    const expected = finding.evidence.find(line => line.startsWith("Expected:"));
    return <section className="exchange">
      <div><h2>Request</h2>{finding.evidence.slice(0, response).map(line => <code key={line}>{line}</code>)}</div>
      <div><h2>Response</h2>{finding.evidence.slice(response).filter(line => line !== expected).map(line => <code key={line}>{line}</code>)}</div>
      <p>{expected}</p>
    </section>;
  }
  const [heading, ...rows] = finding.table ?? [];
  return <>
    <h2>{finding.table ? "Load test" : finding.source}</h2>
    <div className="trace">
      {finding.evidence.map(line => {
        const request = /^(GET|PATCH|POST) /.test(line);
        const response = line.startsWith("Response ");
        return <div key={line} data-response={response} data-request={request}>
          <span aria-hidden="true">{request ? "→" : response ? "←" : ""}</span>
          <code>{line}</code>
        </div>;
      })}
    </div>

    {heading && <table>
      <thead><tr>{heading.map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row[0]}>{row.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody>
    </table>}
  </>;
}
