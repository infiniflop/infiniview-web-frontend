"use client";
import { useInView } from "motion/react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  FileText,
  Minus,
  Plus,
  ShieldCheck,
  Split,
  User,
} from "lucide-react";
import { Toggle } from "./context";
import { revealKeyboardTarget } from "./interaction";

const findings = [
  {
    type: "Security",
    intro: "Infiniview sends the request again after your patch. This time, the guest should be blocked and the author should still see the draft.",
    Icon: ShieldCheck,
    title: "Guests can open private drafts",
    commit: "7bc291e",
    method: "GET",
    path: "/api/drafts/drf_94a2",
    session: "Unauthenticated (Guest)",
    authorization: "None",
    expected: "403 Forbidden",
    file: "src/routes/drafts.ts:48",
    before: '{"draft":{"id":"drf_94a2","title":"Q4 pricing...","visibility":"private"}}',
    after: '{"error":"Forbidden"}',
    action: "Guest blocked (403)",
    outcome: "Author still receives 200 OK",
  },
  {
    type: "Runtime logic",
    intro: "Infiniview applies SAVE10 to a cart with $25 in store credit. The discount should leave that credit intact.",
    Icon: Split,
    title: "Applying a coupon clears store credit",
    commit: "",
    method: "POST",
    path: "/api/cart/coupon",
    session: "Cart with $25 credit",
    authorization: "Test shopper",
    expected: "$25 credit retained",
    file: "src/cart/coupon.ts:72",
    body: '{"coupon":"SAVE10"}',
    before: '{"coupon":"SAVE10","credit":25,"total":65}',
    after: '{"coupon":"SAVE10","credit":0,"total":90}',
    action: "Apply SAVE10 to a $100 cart",
    outcome: "Store credit drops to $0",
  },
  {
    type: "Fix verification",
    intro: "Infiniview saves a new profile cover and reloads the page. The selected image should still be there.",
    Icon: CircleCheck,
    title: "A saved cover resets on reload",
    commit: "24aec61",
    method: "GET",
    path: "/api/profile/cover",
    session: "Saved coast.jpg",
    authorization: "Profile owner",
    expected: "coast.jpg",
    file: "src/profile/cover.ts:31",
    before: '{"cover":"default.jpg"}',
    after: '{"cover":"coast.jpg"}',
    action: "Save coast.jpg and reload",
    outcome: "The chosen cover persists",
  },
];

function ResponseBody({ json }: { json: string }) {
  const pretty = json.includes(",")
    ? JSON.stringify(JSON.parse(json), null, 2)
    : json.replace(":", ": ");
  function highlight(body: string) {
    return body.split(/(?<=:|: )("[^"]*"|\d+)/g).map((token, index) =>
      index % 2 === 0 ? (
        token
      ) : (
        <span key={index} className={token.includes("drf_") ? "identifier" : "value"}>
          {token}
        </span>
      ),
    );
  }
  return (
    <>
      <code className="inline-json">{highlight(json)}</code>
      <code className="multiline">{highlight(pretty)}</code>
    </>
  );
}

function Evidence({ item }: { item: (typeof findings)[number] }) {
  const [feedback, setFeedback] = useState("");
  const timeout = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timeout.current), []);
  const { method, path, body, commit } = item;
  async function copy() {
    const request = [
      method + " " + path + " HTTP/1.1",
      "Host: localhost:3000",
      ...(body ? ["Content-Type: application/json", "Content-Length: " + body.length] : []),
      "",
      body ?? "",
    ].join("\r\n");
    let result;
    try {
      await navigator.clipboard.writeText(request);
      result = "Copied";
    } catch {
      result = "Copy failed";
    }
    window.clearTimeout(timeout.current);
    setFeedback(result);
    timeout.current = window.setTimeout(() => setFeedback(""), 1800);
  }
  return (
    <div className="evidence">
      <div className="request">
        <div className="trace-title">
          <ArrowLeftRight size={18} />
          HTTP request
          <span role="status" data-failed={feedback === "Copy failed"}>
            {feedback}
          </span>
          <button aria-label="Copy request" onClick={copy}>
            {feedback === "Copied" ? <Check size={16} /> : <Copy size={16} />}
          </button>
        </div>
        <code>
          <b>{method}</b> {path}
        </code>
        {body && <code>{body}</code>}
        <div>
          Session{" "}
          <span>
            <User size={15} />
            {item.session}
          </span>
        </div>
        <div>
          Authorization <code>{item.authorization}</code>
        </div>
        <div>
          Expected <code>{item.expected}</code>
        </div>
        <code className="handler">
          <FileText size={17} />
          {item.file}
        </code>
      </div>
      <div className="response">
        <div className="trace-title">
          <Split size={18} />
          Response diff
          <span data-failed={!commit}>
            {commit ? (
              <>
                <span className="verification">
                  <CircleCheck size={17} />
                  Fix verified
                </span>
                <code>{commit}</code>
              </>
            ) : (
              <>
                <CircleAlert size={17} />
                Reproduced
              </>
            )}
          </span>
        </div>
        {[item.before, item.after].map((json, i) => {
          const Sign = i ? Plus : Minus;
          return (
            <div key={json} className="delta" data-good={i === 1}>
              <div>
                <Sign size={15} />
                <code>
                  HTTP/1.1 {i && item.expected === "403 Forbidden" ? item.expected : "200 OK"}
                </code>
                <span>
                  {commit ? (i ? "After patch" : "Before patch") : i ? "Actual" : "Expected"}
                </span>
              </div>
              <div>
                <Sign size={15} />
                <ResponseBody json={json} />
              </div>
            </div>
          );
        })}
        <div className="assertion">
          {commit ? <Check size={17} /> : <CircleAlert size={17} />}
          <span>
            {item.action}
            <span className="separator">{"  ·  "}</span>
            {item.outcome}
          </span>
        </div>
      </div>
    </div>
  );
}

export function Findings() {
  const [current, select] = useState(0);
  const traces = useRef<HTMLDivElement>(null);
  const entered = useInView(traces, { once: true, amount: 0.12 });
  return (
    <section className="bound" id="findings" tabIndex={-1}>
      <div className="flex items-end justify-between">
        <h2>
          Reproduce the bug. <br />
          Veri<span style={{ letterSpacing: "-.008em" }}>f</span>y the fix.
        </h2>
        <p className="finding-intro">
          {findings.map(({ intro }, i) => (
            <span key={intro} aria-hidden={current !== i}>{intro}</span>
          ))}
          <span aria-hidden={current !== -1}>
            Compare the request, the response and the result for each sample finding.
          </span>
        </p>
      </div>
      <div className="samples flex justify-between">
        Sample findings
        <Link href="/preview">
          View sample review <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="finding-list">
        {findings.map((item, i) => {
          const open = current === i;
          return (
            <button
              key={item.title}
              id={`finding-${i}`}
              className="finding-toggle"
              aria-controls={`evidence-${i}`}
              aria-expanded={open}
              onClick={(event) => {
                revealKeyboardTarget(event.currentTarget);
                select(open ? -1 : i);
              }}
            >
              <span>
                <item.Icon size={18} />
                {item.type}
              </span>
              <strong>{item.title}</strong>
              <span>
                {item.commit ? (
                  <>
                    <CircleCheck size={16} />
                    Fix verified
                  </>
                ) : (
                  <>
                    <CircleAlert size={16} />
                    Reproduced
                  </>
                )}
              </span>
              <Toggle open={open} />
            </button>
          );
        })}
      </div>
      {/* Overlapping grid items reserve the tallest trace at each breakpoint. */}
      <div className="traces" ref={traces} data-entered={entered}>
        {findings.map((item, i) => (
          <div
            key={item.title}
            id={`evidence-${i}`}
            role="region"
            aria-labelledby={`finding-${i}`}
            inert={current !== i}
          >
            <Evidence key={current === i ? "open" : "closed"} item={item} />
          </div>
        ))}
        <div className="outcomes" inert={current !== -1}>
          {findings.map(({ path, action, outcome, commit }) => (
            <div key={path}>
              <code>{path}</code>
              <span>{action}</span>
              <strong>
                {commit ? <CircleCheck size={17} /> : <CircleAlert size={17} />}
                {outcome}
              </strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
