import { ArrowLeft, Check, Copy, FileCode, Package, ShieldCheck, ShieldOff } from "lucide-react";
import { useState } from "react";
import { hasVerifiedProof, verificationLabel, type Finding, type Review } from "./reviews";
import { Evidence } from "./evidence";

export function FindingDetail({ review, finding, initialView, live, suppressed, toggle }: {
  review: Review;
  finding: Finding;
  initialView: string | null;
  live: boolean;
  suppressed: boolean;
  toggle: () => void;
}) {
  const verified = hasVerifiedProof(finding);
  const tabs = [verified ? "Proof" : "Evidence", "Attack path", "Code", "Fix"];
  const [active, setActive] = useState(() => initialView === "remediation"
    ? "Fix"
    : tabs.find(tab => tab.toLowerCase().replace(" ", "-") === initialView) ?? tabs[0]);
  const [copyStatus, setCopyStatus] = useState("Copy fix prompt");
  const prompt = [finding.title, finding.file, finding.fix].join("\n\n");
  const bundle = encodeURIComponent(JSON.stringify(finding, null, 2));
  const base = `/preview?review=${review.id}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Select text in Fix to copy");
      setActive("Fix");
    }
  }

  return (
    <div className="finding">
      <a className="back" data-back href={initialView === "findings" ? "/preview?view=findings" : base + (live ? "&live=1" : "") + (initialView === "history" ? "&view=history" : "")}><ArrowLeft size={15} />{initialView === "findings" ? "Back to findings" : live ? "Back to scan" : "Back to review"}</a>
      <h1 tabIndex={-1}>{finding.title}</h1>
      <div className="states">
        <span className="severity" data-tone={finding.severity}>{finding.severity}</span>
        <span className={verified ? "verified" : ""}>
          {verified && <Check size={13} />}{verificationLabel(finding)}
        </span>
        <span className="suppression-state" aria-hidden={!suppressed}><ShieldOff size={13} />Suppressed</span>
      </div>
      <div className="context">
        <p><b>Impact.</b> {finding.impact}</p>
        <div><FileCode size={14} /><code>{finding.file}</code><span>{finding.category}</span></div>
      </div>

      <div className="evidence-grid">
        <div>
          <div className="segments" role="tablist" aria-label="Finding evidence" onKeyDown={event => {
            const index = tabs.indexOf(active);
            const next = {
              ArrowRight: (index + 1) % tabs.length,
              ArrowLeft: (index + tabs.length - 1) % tabs.length,
              Home: 0,
              End: tabs.length - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            const tab = event.currentTarget.querySelectorAll<HTMLAnchorElement>("a")[next];
            tab.focus();
            tab.click();
          }}>
            {tabs.map(tab => (
              <a key={tab} role="tab" id={`tab-${tab.replace(" ", "-")}`} aria-controls={`panel-${tab.replace(" ", "-")}`}
                aria-selected={tab === active} tabIndex={tab === active ? 0 : -1}
                href={`${base}&finding=${finding.id}&view=${tab.toLowerCase().replace(" ", "-")}#tab-${tab.replace(" ", "-")}`}
                onClick={event => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  setActive(tab);
                }}>
                {tab}
              </a>
            ))}
          </div>
          <div className="frame">
            <div className="panels">
              {tabs.map(tab => (
                <section key={tab} role="tabpanel" tabIndex={0} id={`panel-${tab.replace(" ", "-")}`}
                  aria-labelledby={`tab-${tab.replace(" ", "-")}`} inert={active !== tab} aria-hidden={active !== tab}>
                  {tab === tabs[0] && <Evidence finding={finding} />}
                  {tab === "Attack path" && <ol>{finding.steps.map(step => <li key={step}>{step}</li>)}</ol>}
                  {tab === "Code" && <><h2>Current code</h2><pre><code>{finding.code}</code></pre></>}
                  {tab === "Fix" && <><h2>Suggested fix</h2><p>{finding.fix}</p></>}
                </section>
              ))}
            </div>
          </div>
        </div>

        <aside aria-label="Verification and actions">
          <section>
            <h2>Evidence bundle</h2>
            <a className="button" download={`${finding.id}.json`} href={`data:application/json;charset=utf-8,${bundle}`}>
              <Package size={16} />Download evidence bundle
            </a>
            <button className="button" aria-label={copyStatus} onClick={copy}><Copy size={16} /><span role="status">{copyStatus}</span></button>
          </section>
          <section>
            <h2>Details</h2>
            <dl>
              <div><dt>Evidence</dt><dd>{finding.category === "Code review" ? "Static analysis" : "Runtime"}</dd></div>
              <div><dt>Confidence</dt><dd>{finding.confidence ? finding.confidence + "%" : "Not reported"}</dd></div>
              <div><dt>First seen</dt><dd>{finding.firstSeen}</dd></div>
              <div><dt>Rule</dt><dd><code>{finding.rule}</code></dd></div>
              <div><dt>Source</dt><dd>{finding.source}</dd></div>
              <div><dt>Category</dt><dd>{finding.category}</dd></div>
            </dl>
          </section>
          <section className="suppress">
            <h2>{suppressed ? "Finding suppressed" : "False positive?"}</h2>
            <p>{suppressed ? "This finding is marked as suppressed." : "Suppress this finding for this repository."}</p>
            <button className="button" onClick={toggle}>
              {suppressed ? <ShieldCheck size={14} /> : <ShieldOff size={14} />}
              {suppressed ? "Remove suppression" : "Suppress for this repo"}
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
