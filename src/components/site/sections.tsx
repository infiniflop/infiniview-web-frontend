import { ArrowDown, Sunrise, Sun } from "lucide-react";
import { FAQ } from "../skylight/context";
import { WaitlistForm } from "./waitlist-form";

export function Plans() {
  return (
    <div className="plans">
      <article>
        <small><Sun size={20} /> At launch</small>
        <h3>Free</h3>
        <p>
          Keep reviewing on the free plan when pricing launches. We’ll publish usage limits before the
          change.
        </p>
      </article>
      <article>
        <small><Sunrise size={20} /> By invitation</small>
        <h3>Early Access</h3>
        <p>Try Infiniview at no cost. Early Access becomes Free when pricing launches.</p>
        <a href="#waitlist">
          Join the waitlist <ArrowDown size={15} />
        </a>
      </article>
    </div>
  );
}
const questions = [
  [
    "How much does early access cost?",
    "Early access is free by invitation. Joining the waitlist doesn’t commit you to a paid plan.",
  ],
  [
    "Can I review a backend service on its own?",
    "Infiniview supports browser-based web apps. A repository that can’t serve a supported app can be blocked.",
  ],
  [
    "Does a clean review mean the app is secure?",
    "No. A review covers the checks that ran and the paths they reached. Look for skipped checks and missing configuration before you merge.",
  ],
  [
    "Does the sample connect to GitHub?",
    "No. The sample uses fictional data. You can inspect the review without signing in or connecting a repository.",
  ],
  [
    "What happens after early access?",
    "Your account moves to the Free plan when pricing launches. We’ll publish usage limits before the change.",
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
export function Closing() {
  return (
    <section className="section closing" id="waitlist">
      <h2>Bring your next pull request.</h2>
      <div className="skylight signup">
        <WaitlistForm id="join" />
      </div>
    </section>
  );
}
