"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowUpRight,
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
  const reduce = useReducedMotion();
  return (
    <MotionConfig
      reducedMotion="user"
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36 }}
    >
      {children}
    </MotionConfig>
  );
}

export function Menu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const media = matchMedia("(max-width: 900px)");
    function close() {
      setOpen(false);
    }
    media.addEventListener("change", close);
    window.addEventListener("popstate", close);
    return () => {
      media.removeEventListener("change", close);
      window.removeEventListener("popstate", close);
    };
  }, []);
  return (
    <div
      className="menu"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        aria-expanded={open}
        aria-label="Navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? (
          <X />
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
        <b>Double-credit reproduced</b> <span className="separator">·</span> <code>evt_8f24</code> →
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
  const [active, setActive] = useState(1);
  return (
    <section id="how-it-works">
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
        <div className="agents">
          <div className="branch flex items-center justify-between">
            <span>
              <GitPullRequest size={21} />
              <b>PR #491</b> · <code>feat/checkout-webhooks</code>
            </span>
            <span>
              Preview  · <code>localhost:3000</code>
              <strong>●  Active</strong>
            </span>
          </div>
          {agents.map(({ name, icon: Icon, description, detail }, i) => (
            <motion.button
              layout="position"
              key={name}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              {active === i && <motion.span layoutId="active-check" className="agent-bar" />}
              <span className="agent-title">
                <Icon size={20} />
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
                      ML-DSA · FIPS 204 <ArrowUpRight size={16} />
                    </>
                  )}
                </span>
              </span>
              <span>{description}</span>
              <AnimatePresence initial={false}>
                {active === i && (
                  <motion.span
                    className="handoff"
                    initial={{ opacity: 0, y: -7 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {detail}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Reveal({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: -7 }} animate={{ opacity: 1, y: 0 }}>
      {children}
    </motion.div>
  );
}
export function Toggle({ open }: { open: boolean }) {
  return (
    <motion.span aria-hidden initial={false} animate={{ rotate: open ? 180 : 0 }}>
      <Plus size={21} className={open ? "minus" : ""} />
    </motion.span>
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
export function FAQ() {
  const [current, setCurrent] = useState(0);
  return (
    <div className="faq">
      {questions.map(([title, answer], i) => (
        <motion.div key={title} layout="position">
          <button aria-expanded={current === i} onClick={() => setCurrent(i === current ? -1 : i)}>
            {title}
            <Toggle open={current === i} />
          </button>
          <AnimatePresence initial={false}>
            {current === i && (
              <Reveal>
                <p>{answer}</p>
              </Reveal>
            )}
          </AnimatePresence>
        </motion.div>
      ))}
    </div>
  );
}
