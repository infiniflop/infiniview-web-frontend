"use client";
import { useId, useState, useEffect, useRef, type ReactNode } from "react";
import { useViewportFloor } from "../site/use-viewport-floor";
import { MotionConfig, useInView } from "motion/react";
import { revealKeyboardTarget, useCompact, useFragmentFocus, useMedia } from "./interaction";
import {
  Activity,
  CircleAlert,
  CodeXml,
  CornerDownRight,
  GitBranch,
  GitPullRequest,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";

export function Motion({ children }: { children: ReactNode }) {
  useFragmentFocus();
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function Menu({ children, access }: { children: ReactNode; access: ReactNode }) {
  const [open, setOpen] = useState(false);
  const compact = useCompact(900);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const media = matchMedia("(max-width: 900px)");
    function close() {
      setOpen(false);
    }
    function dismiss(e: Event) {
      if (!menu.current?.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      close();
      trigger.current?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    media.addEventListener("change", close);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
      media.removeEventListener("change", close);
      window.removeEventListener("popstate", close);
    };
  }, [open]);
  const navigation = (
    <div className="menu" ref={menu}>
      <button
        ref={trigger}
        aria-expanded={open}
        aria-label="Navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? (
          <X size={22} />
        ) : (
          <svg aria-hidden width="22" height="22" viewBox="0 0 22 22">
            <path
              d="M2 8H20M2 14H20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>
      <nav data-open={open} inert={compact && !open} onClick={() => setOpen(false)}>
        {children}
      </nav>
    </div>
  );
  return (
    <>
      {compact && access}
      {navigation}
      {!compact && access}
    </>
  );
}

const agents = [
  {
    name: "Code review",
    task: "Check the billing route for retry protection.",
    icon: CodeXml,
    description: (
      <>
        Missing idempotency lock in <code>src/api/webhooks.ts:64</code>
      </>
    ),
    detail: "Shared the billing route and retry condition for replay.",
  },
  {
    name: "Security simulation",
    task: "Replay the signed request against the same account.",
    icon: ShieldCheck,
    description: "Replayed the signed webhook twice on the route flagged by code review.",
    detail: "Replayed evt_8f24 twice against the same account.",
  },
  {
    name: "Stress & load test",
    task: "Send concurrent retries to the billing route.",
    icon: Activity,
    description: (
      <>
        Sent 40 concurrent retries to <code>POST /api/webhooks/billing</code>
      </>
    ),
    detail: "Collecting ledger entries for the parallel requests.",
  },
  {
    name: "Post-quantum",
    task: "Locate the signature verifier and map its replacement.",
    icon: KeyRound,
    description: (
      <>
        Mapped the ECDSA P-256 verifier in <code>signing/artifact.go:91</code>
      </>
    ),
    detail: "Added the artifact verifier to the signature migration map.",
  },
];

// One webhook fans out to two ledger entries. Keep the original event ID
// visible through the split so the duplicate is legible without motion too.
function Receipt() {
  return (
    <>
      <CircleAlert size={15} />
      <b>Load test <span>Double credit reproduced</span></b>
      <span className="credits">
        <code>evt_8f24</code>
        <svg width="40" height="36" viewBox="0 0 40 36" fill="none" aria-hidden>
          <path d="M0 18C24 18 16 8 40 8M0 18C24 18 16 28 40 28" stroke="currentColor" />
        </svg>
        <span className="sr-only">2 credits of $50.00</span>
        <code aria-hidden>+$50.00</code>
        <code aria-hidden>+$50.00</code>
      </span>
    </>
  );
}

export function Context() {
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [manualStep, setManualStep] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const current = reduced ? manualStep ?? agents.length : step;
  const complete = current === agents.length;
  const active = complete ? 2 : current;
  function inspect(index: number) {
    setReplaying(false);
    if (reduced) setManualStep(index);
    else setStep(index);
  }
  const panel = useRef<HTMLDivElement>(null);
  const entered = useInView(panel, { amount: 0.45 });
  const cycling = entered && !reduced && (replaying || (!hovered && !focused));
  useEffect(() => {
    if (!cycling) return;
    let timer: number;
    function sync() {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        if (complete) setReplaying(false);
        setStep(complete ? 0 : step + 1);
      }, complete ? 3200 : 1500);
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [cycling, step, complete]);
  return (
    <section id="how-it-works" tabIndex={-1}>
      <div className="bound flex justify-between">
        <div className="sandbox">
          <h2>
            A sandbox for <br />
            eve<span style={{ letterSpacing: "-.014em" }}>r</span>y pull request.
          </h2>
          <p>
            Infiniview starts your branch in an isolated, <br />
            ephemeral sandbox. Security agents test <br />
            what code review flags. Load tests show <br />
            what happens when requests overlap.
          </p>
          <div>
            <code className="flex items-center gap-[9px]">
              <GitBranch size={20} />
              infiniflop/infiniview
            </code>
            Every agent sees the same running app, <br />
            request history, and findings.
          </div>
        </div>
        <div
          className="agents"
          ref={panel}
          data-entered={entered}
          data-complete={complete}
          onPointerMove={(event) => {
            // Scrolling a row under a stationary cursor isn't a takeover.
            if (!replaying && !reduced && event.pointerType !== "touch") setHovered(true);
          }}
          onPointerLeave={() => setHovered(false)}
          onBlur={() => setFocused(false)}
        >
          <div className="branch flex items-center justify-between">
            <span>
              <GitPullRequest size={21} />
              <b>PR #491</b>
              <code>feat/checkout-webhooks</code>
            </span>
            <span>
              Preview <code>localhost:3000</code>
              <strong>●  Active</strong>
            </span>
            <button
              className="rerun"
              aria-controls="shared-context"
              onClick={() => {
                setHovered(false);
                setFocused(false);
                if (reduced) setManualStep(complete ? 0 : agents.length);
                else {
                  setReplaying(true);
                  setStep(0);
                }
              }}
            >
              <RotateCcw size={16} />
              <span>{reduced ? (complete ? "Reset pipeline" : "Show pipeline result") : "Replay pipeline"}</span>
            </button>
          </div>
          <div className="agent-flow">
            <span className="agent-track" aria-hidden>
              <span style={{ transform: `scaleY(${active / (agents.length - 1)})` }} />
              <i style={{ transform: `translateY(${active * 100}%)` }}>
                <code>evt_8f24</code>
              </i>
            </span>
            {agents.map(({ name, icon: Icon, description, task }, i) => (
              <button
                key={name}
                aria-pressed={!complete && active === i}
                data-reached={complete || i <= active}
                aria-controls="shared-context"
                data-passed={complete || i < active}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) {
                    setFocused(true);
                    inspect(i);
                  }
                }}
                onPointerMove={(event) => {
                  if (event.pointerType !== "touch" && !complete && !replaying && !reduced && !focused && step !== i) {
                    inspect(i);
                  }
                }}
                onClick={(event) => {
                  revealKeyboardTarget(event.currentTarget);
                  if (event.currentTarget.matches(":hover")) setHovered(true);
                  inspect(i);
                }}
              >
                <span className="agent-title">
                  <Icon size={19} />
                  <b>{name}</b>
                  <span>
                    {i === 0 ? (
                      <>
                        <CornerDownRight size={15} />
                        Shared to context
                      </>
                    ) : i === 1 ? (
                      <span className="retry">
                        <span>POST</span>
                        <span>× 2</span>
                      </span>
                    ) : i === 2 ? (
                      <>
                        <svg aria-hidden width="48" height="16" viewBox="0 0 48 16">
                          {Array.from({ length: 8 }, (_, j) => (
                            <path
                              key={j}
                              d={`M${3 + j * 6} 1v14`}
                              stroke="currentColor"
                              strokeWidth="4"
                              strokeDasharray="2 1"
                              style={{ animationDelay: 320 + j * 65 + "ms" }}
                            />
                          ))}
                        </svg>
                        40 retries
                      </>
                    ) : (
                      <>
                        ML-DSA <span>FIPS 204</span>
                      </>
                    )}
                  </span>
                </span>
                <span className="agent-output">
                  <span>{task}</span>
                  <span>{description}</span>
                </span>
              </button>
            ))}
          </div>
          <div id="shared-context" aria-live={focused ? "polite" : "off"} aria-atomic="true">
            {agents.map(({ name, detail }, i) => (
              <div className="handoff" key={name} aria-hidden={complete || i !== active}>
                {detail}
              </div>
            ))}
            <div className="handoff" aria-hidden={!complete}>
              <Receipt />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const questions = [
  [
    "Where does my pull request run?",
    "Each pull request runs in its own isolated, ephemeral sandbox. Infiniview checks out your branch, starts the app, runs security and behavior verification, and tears down the environment and all local files as soon as the run ends.",
  ],
  [
    "Which GitHub permissions does Infiniview need?",
    "Select the repositories you want to review. Infiniview needs to read the code and pull request details to check out the branch. Review the full permission list on the GitHub installation screen.",
  ],
  [
    "How are secrets handled during a run?",
    "Use test credentials scoped to the sandbox. Keep production secrets out of the test environment. The sandbox and its local files are removed when the run ends.",
  ],
  [
    "What happens if my app can’t start?",
    "The run reports the startup failure. Check the install command, required environment variables, and listening port, then retry. Checks that need a running app stay incomplete.",
  ],
];
export function FAQ({ items = questions }: { items?: string[][] }) {
  const [open, setOpen] = useState([0]);
  const keepViewport = useViewportFloor();
  const id = useId();
  return (
    <div className="faq">
      {items.map(([title, answer], i) => (
        <div key={title}>
          <button
            aria-expanded={open.includes(i)}
            aria-controls={`${id}-${i}`}
            onClick={(event) => {
              revealKeyboardTarget(event.currentTarget);
              keepViewport();
              setOpen((rows) => rows.includes(i) ? rows.filter((n) => n !== i) : [...rows, i]);
            }}
          >
            <span>{title}</span>
            <span className="cross" aria-hidden />
          </button>
          <div className="answer" id={`${id}-${i}`} aria-hidden={!open.includes(i)}>
            <div><p>{answer}</p></div>
          </div>
        </div>
      ))}
      <noscript>
        {items.map(([title, answer]) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </noscript>
    </div>
  );
}
