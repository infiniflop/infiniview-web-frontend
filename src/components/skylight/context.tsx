"use client";
import { useId, useState, useEffect, useRef, type ReactNode } from "react";
import { useViewportFloor } from "../site/use-viewport-floor";
import { MotionConfig, useInView } from "motion/react";
import { revealKeyboardTarget, useCompact, useFragmentFocus } from "./interaction";
import {
  Activity,
  CircleAlert,
  CodeXml,
  CornerDownRight,
  GitBranch,
  GitPullRequest,
  KeyRound,
  Plus,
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
      <nav data-open={open} onClick={() => setOpen(false)}>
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
    icon: ShieldCheck,
    description: "Replayed the signed webhook twice on the route flagged by code review.",
    detail: (
      <>
        <CircleAlert size={15} />
        <b>Double-credit reproduced</b>
        <code>evt_8f24</code> →
         2 credits of $50.00
      </>
    ),
  },
  {
    name: "Stress & load test",
    icon: Activity,
    description: (
      <>
        Sent 40 concurrent retries to <code>POST /api/webhooks/billing</code>
      </>
    ),
    detail: "The same event credited twice under load. The run traced the verifier.",
  },
  {
    name: "Post-quantum",
    icon: KeyRound,
    description: (
      <>
        Mapped the ECDSA P-256 verifier in <code>src/billing/verify.ts</code>
      </>
    ),
    detail: "Added the webhook verifier to the signature migration map.",
  },
];

export function Context() {
  const [selected, select] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const active = selected ?? step;
  const panel = useRef<HTMLDivElement>(null);
  const entered = useInView(panel, { amount: 0.45 });
  const cycling = entered && selected === null && !hovered && !focused;
  useEffect(() => {
    if (!cycling) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    function sync() {
      clearInterval(timer);
      if (reduced.matches || document.hidden) return;
      timer = window.setInterval(() => setStep((i) => (i + 1) % agents.length), 2800);
    }
    sync();
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [cycling]);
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
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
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
          </div>
          <div className="agent-flow">
            <span className="agent-track" aria-hidden>
              <span style={{ transform: `translateY(${active * 100}%)` }} />
            </span>
            {agents.map(({ name, icon: Icon, description }, i) => (
              <button
                key={name}
                aria-pressed={active === i}
                aria-controls="shared-context"
                onClick={(event) => {
                  revealKeyboardTarget(event.currentTarget);
                  select(i);
                }}
              >
                <span className="agent-title">
                  <Icon size={19} />
                  <b>{name}</b>
                  <span>
                    {i < 2 ? (
                      <>
                        <CornerDownRight size={15} />
                        Shared to context
                      </>
                    ) : i === 2 ? (
                      "Race confirmed under load"
                    ) : (
                      <>
                        ML-DSA <span>FIPS 204</span>
                      </>
                    )}
                  </span>
                </span>
                <span>{description}</span>
              </button>
            ))}
          </div>
          <div id="shared-context" aria-live={selected === null ? "off" : "polite"} aria-atomic="true">
            {agents.map(({ name, detail }, i) => (
              <div className="handoff" key={name} aria-hidden={i !== active}>
                {detail}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Toggle({ open }: { open: boolean }) {
  return (
    <span aria-hidden>
      <Plus size={21} className={open ? "minus" : ""} />
    </span>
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
            <Toggle open={open.includes(i)} />
          </button>
          <p id={`${id}-${i}`} hidden={!open.includes(i)}>{answer}</p>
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
