"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { EMAIL_RE } from "@/lib/site/email";

type Status = "idle" | "loading" | "success" | "already" | "error" | "invalid" | "limited";

/**
 * Waitlist form. Same API contract as before: POST /api/waitlist {email}. The confirmation is only
 * shown once the server has said yes (a "You're on the list" that can turn out false is worse than
 * a half-second of "Joining…"); every failure puts the visitor back in the field with a reason.
 */
export function WaitlistForm({ id }: { id: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const doneRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === "loading") return; // aria-disabled, not disabled: a focused button must not lose focus

    if (!EMAIL_RE.test(email)) {
      setStatus("invalid");

      inputRef.current?.focus();
      return;
    }

    setStatus("loading");
    const abort = new AbortController();
    const timer = window.setTimeout(() => abort.abort(), 10_000); // a hung request must not hang the form
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        signal: abort.signal,
      });
      if (res.ok) {
        // the address is saved once the response is ok; an unreadable body must not turn that into an error
        const data = await res.json().catch(() => null);
        setStatus(data?.message === "already_registered" ? "already" : "success");
        return;
      }
      const body = await res.json().catch(() => null);
      setStatus(
        res.status === 429
          ? "limited"
          : res.status === 400 && body?.error === "invalid_email"
            ? "invalid"
            : "error",
      );
    } catch {
      setStatus("error");
    } finally {
      window.clearTimeout(timer);
    }
    // back to the field, with the reason in the (already mounted) live region
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // the form is replaced by the confirmation: move focus to it (which also announces it) and bring it in
  useEffect(() => {
    if (status !== "success" && status !== "already") return;
    const el = doneRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
  }, [status]);

  if (status === "success" || status === "already") {
    return (
      <div id={id} ref={doneRef} role="status" tabIndex={-1} className="done">
        <Check />
        <span>
          {status === "already"
            ? "You’re already on the list. We’ll be in touch."
            : "You’re on the list. We’ll be in touch."}
        </span>
      </div>
    );
  }

  return (
    <form
      id={id}
      onSubmit={handleSubmit}
      // before the script has loaded (or without it) a native submit must not put the address in the URL
      method="post"
      action="/api/waitlist"
      aria-busy={status === "loading"}
    >
      <div className="waitlist">
        <label htmlFor={`${id}-email`} className="sr-only">
          Work email
        </label>
        <input
          id={`${id}-email`}
          ref={inputRef}
          type="email"
          name="email"
          maxLength={254}
          autoComplete="email"
          inputMode="email"
          required
          placeholder="you@company.com"
          value={email}
          aria-invalid={status === "invalid"}
          readOnly={status === "loading"}
          aria-describedby={
            status === "invalid" || status === "error" || status === "limited" ? `${id}-msg` : undefined
          }
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === "invalid" || status === "error" || status === "limited") setStatus("idle");
          }}
          className="waitlist-input"
        />
        <button type="submit" className="btn" aria-disabled={status === "loading"}>
          {status === "loading" ? (
            "Joining…"
          ) : (
            <>
              Get early access
              <ArrowRight className="arrow" size={17} strokeWidth={2.6} />
            </>
          )}
        </button>
      </div>
      <p id={`${id}-msg`} aria-live="polite" className="waitlist-msg">
        {status === "loading" && <span className="sr-only">Joining the waitlist…</span>}
        {status === "invalid" && "Enter a valid email address."}
        {status === "error" && "Something went wrong. Try again."}
        {status === "limited" && "Too many attempts. Please try again in a few minutes."}
      </p>
    </form>
  );
}
