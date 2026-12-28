"use client";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { useState, useEffect } from "react";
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
import { Reveal, Toggle } from "./context";

const findings = [
  {
    type: "Security",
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
    result: "Guest blocked (403)  ·  Author still receives 200 OK",
  },
  {
    type: "Runtime logic",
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
    result: "Apply SAVE10 to a $100 cart  ·  Store credit drops to $0",
  },
  {
    type: "Fix verification",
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
    result: "Save coast.jpg and reload  ·  The chosen cover persists",
  },
];

function Evidence({ item }: { item: (typeof findings)[number] }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (feedback) {
      const id = setTimeout(() => setFeedback(""), 1800);
      return () => clearTimeout(id);
    }
  }, [feedback]);
  const { method, path, body, commit } = item;
  async function copy() {
    const request = [
      method + " " + path + " HTTP/1.1",
      "Host: localhost:3000",
      ...(body ? ["Content-Type: application/json", "Content-Length: " + body.length] : []),
      "",
      body ?? "",
    ].join("\r\n");
    try {
      await navigator.clipboard.writeText(request);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
  }
  return (
    <div className="evidence">
      <div className="request">
        <div className="trace-title">
          <ArrowLeftRight size={18} />
          HTTP request
          <button aria-label="Copy request" onClick={copy}>
            <span role="status">{feedback}</span>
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
          <ArrowUpRight size={17} />
        </code>
      </div>
      <div className="response">
        <div className="trace-title">
          <Split size={18} />
          Response diff
          <span>
            {commit ? (
              <>
                <CircleCheck size={17} />
                Fix verified <code>·  {commit}</code>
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
            <div key={json} className="delta" data-good={commit ? i === 1 : i === 0}>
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
                <code>
                  {json.split(/(?<=:)("[^"]*"|\d+)/g).map((token, j) =>
                    j % 2 ? (
                      <span
                        key={j}
                        style={{ color: token.includes("drf_") ? "#296399" : "var(--diff)" }}
                      >
                        {token}
                      </span>
                    ) : (
                      token
                    ),
                  )}
                </code>
              </div>
            </div>
          );
        })}
        <div className="assertion">
          {commit ? <Check size={17} /> : <CircleAlert size={17} />}
          {item.result}
        </div>
      </div>
    </div>
  );
}

export function Findings() {
  const [current, setCurrent] = useState(0);
  return (
    <section className="bound" id="findings">
      <div className="flex items-end justify-between">
        <h2>
          Reproduce the bug. <br />
          Veri<span style={{ letterSpacing: "-.008em" }}>f</span>y the fix.
        </h2>
        <p>
          Infiniview sends the request again after your <br />
          patch. This time, the guest should be blocked <br />
          and the author should still see the draft.
        </p>
      </div>
      <div className="samples flex justify-between">
        Sample findings
        <Link href="/preview">
          View sample review <ArrowUpRight size={16} />
        </Link>
      </div>
      {findings.map((item, i) => {
        const open = current === i;
        return (
          <motion.div layout="position" key={item.title}>
            <button
              className="finding-toggle"
              aria-expanded={open}
              onClick={() => setCurrent(open ? -1 : i)}
            >
              <span>
                <item.Icon size={21} />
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
            <AnimatePresence initial={false}>
              {open && (
                <Reveal>
                  <Evidence item={item} />
                </Reveal>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </section>
  );
}
