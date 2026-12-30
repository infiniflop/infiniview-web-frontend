"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Arrow } from "../skylight/brand";
import { Mail, Check } from "lucide-react";
import { EMAIL_RE, WAITLIST_UNAVAILABLE } from "@/lib/site/email";

type Status = "idle" | "loading" | "success" | "already" | "error" | "invalid" | "limited" | "unavailable" | "location";

/**
 * Waitlist form. The same eligibility notice applies to native and JSON submissions. The confirmation is only
 * shown once the server has said yes (a "You're on the list" that can turn out false is worse than
 * a half-second of "Joining…"); every failure puts the visitor back in the field with a reason.
 */
export function WaitlistForm({ id }: { id: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const doneRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const focusConfirmation = useRef(false);

  useEffect(() => () => request.current?.abort(), []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    // WebKit can blur the button on both the first and a repeat press. Give
    // the form a focus owner before checking for an in-flight request.
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    if (!form.contains(document.activeElement)) submitter?.focus({ preventScroll: true });
    if (request.current) return;

    // Autofill can update the field without dispatching a change event.
    const email = inputRef.current?.value ?? "";
    if (!EMAIL_RE.test(email)) {
      setStatus("invalid");

      inputRef.current?.focus();
      return;
    }

    const consent = form.elements.namedItem("usConsent");
    if (!(consent instanceof HTMLInputElement) || !consent.reportValidity() || !consent.checked) return;

    setStatus("loading");
    const abort = new AbortController();
    request.current = abort;
    const timer = window.setTimeout(() => abort.abort(), 10_000); // a hung request must not hang the form
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consent: consent.checked, country: consent.value }),
        signal: abort.signal,
      });
      if (res.ok) {
        // the address is saved once the response is ok; an unreadable body must not turn that into an error
        const data = await res.json().catch(() => null);
        focusConfirmation.current = form.contains(document.activeElement);
        setStatus(data?.message === "already_registered" ? "already" : "success");
        return;
      }
      const body = await res.json().catch(() => null);
      if (res.status === 403 && body?.error === "us_location_required") {
        setStatus("location");
        return;
      }
      if (res.status === 503 && body?.error === "waitlist_unavailable") {
        setStatus("unavailable");
        return;
      }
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
      request.current = null;
    }
  };

  const hasError =
    status === "location" || status === "invalid" || status === "error" || status === "limited" || status === "unavailable";

  // A late response must not pull focus away from another field or link.
  useEffect(() => {
    if (status === "success" || status === "already") {
      if (focusConfirmation.current && document.activeElement === document.body) {
        doneRef.current?.focus({ preventScroll: true });
      }
    } else if (hasError) {
      const input = inputRef.current;
      if (input?.form?.contains(document.activeElement)) input.focus();
    }
  }, [status, hasError]);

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
      // Leave native validation enabled until the submit handler is attached.
      ref={form => { if (form) form.noValidate = true; }}
      // before the script has loaded (or without it) a native submit must not put the address in the URL
      method="post"
      action="/api/waitlist"
      aria-busy={status === "loading"}
    >
      <div className="waitlist">
        <label htmlFor={`${id}-email`} className="sr-only">
          Email
        </label>
        <Mail size={19} />
        <input
          id={`${id}-email`}
          ref={inputRef}
          type="email"
          name="email"
          maxLength={254}
          autoComplete="email"
          inputMode="email"
          required
          placeholder="Email"
          aria-invalid={status === "invalid"}
          readOnly={status === "loading"}
          aria-describedby={hasError ? `${id}-msg` : undefined}
          onChange={() => {
            if (hasError) setStatus("idle");
          }}
          className="waitlist-input"
        />
        <button
          type="submit"
          className="primary"
          aria-disabled={status === "loading"}
        >
          <span className="waitlist-label">
            Join the waitlist
            <Arrow />
          </span>
          {status === "loading" && <span className="waitlist-loading">Joining…</span>}
        </button>
      </div>
      <label className="waitlist-consent">
        <input type="checkbox" name="usConsent" value="US" required disabled={status === "loading"} />
        I’m in the US and want waitlist emails.
      </label>
      <p id={`${id}-msg`} aria-live="polite" className="waitlist-msg">
        {status === "loading" && <span className="sr-only">Joining the waitlist…</span>}
        {status === "invalid" && "Enter a valid email address."}
        {status === "error" && "We couldn’t confirm your signup. Try again."}
        {status === "unavailable" && WAITLIST_UNAVAILABLE}
        {status === "location" && "We couldn’t verify a US connection. Your email wasn’t saved."}
        {status === "limited" && "Too many attempts. Please try again in a few minutes."}
      </p>
    </form>
  );
}
