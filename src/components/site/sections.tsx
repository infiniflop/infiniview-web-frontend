import { Arrow } from "../skylight/brand";
import { ArrowDown } from "lucide-react";
import { FAQ } from "../skylight/context";
import { WaitlistForm } from "./waitlist-form";

export function Signup({ open }: { open: boolean }) {
  if (!open) return <WaitlistForm id="join" />;
  return (
    <>
      <a className="primary relative" href="https://app.infiniview.dev/login?intent=signup">
        Sign up for free <Arrow />
      </a>
      <details className="relative">
        <summary>Join the waitlist instead</summary>
        <WaitlistForm id="join" />
      </details>
    </>
  );
}

export function Plans({ open }: { open: boolean }) {
  return (
    <div className="plans">
      <article>
        <div><h3>Early Access</h3><small>{open ? "Open now" : "By invitation"}</small></div>
        <p>{open ? "Free for US adults." : "Free by invitation in the US."} Billing is off. Agents share your limit of five scans per UTC week.</p>
        <a href="#waitlist">
          {open ? "Sign up for free" : "Join the waitlist"} <ArrowDown size={15} />
        </a>
      </article>
      <article>
        <div><h3>Free</h3><small>At launch</small></div>
        <p>Your account moves to this plan when pricing launches. We’ll publish the usage limits first.</p>
      </article>
    </div>
  );
}
const questions = [
  [
    "Does joining the waitlist commit me to a paid plan?",
    "No. Early access is free, and your account moves to the Free plan when pricing launches.",
  ],
  [
    "Can I review a backend service on its own?",
    "Yes. Eligible services can run in a sandbox when setup succeeds. Check the report for what actually ran.",
  ],
  [
    "Can I export the cryptography inventory?",
    "Paid plans include the detailed inventory and CycloneDX export. The post-quantum readiness score is free.",
  ],
  [
    "Does a clean review mean the app is secure?",
    "No. Attack and load tests require the repository owner’s active testing consent and never run on forked pull request code. Look for skipped checks and missing configuration before you merge.",
  ],
  [
    "Does the demo connect to GitHub?",
    "No. It uses made-up data, and you don’t need to sign in.",
  ],
];
export function Faq() {
  return (
    <section className="grid section" id="faq">
      <h2>Questions about <br />early access</h2>
      <FAQ items={questions} />
    </section>
  );
}
export function Closing({ open }: { open: boolean }) {
  return (
    <section className="section closing" id="waitlist">
      <h2>{open ? "Get early access" : "Join the waitlist"}</h2>
      <p>{open ? "Free for people 18 or older in the US." : "Free early access by invitation."}</p>
      <div className="skylight signup">
        <Signup open={open} />
      </div>
    </section>
  );
}
