import { ArrowDown, Plus } from "lucide-react";
import { WaitlistForm } from "./waitlist-form";

export function Plans() {
  return (
    <div className="plans">
      <article>
        <small>At launch</small>
        <h3>Free</h3>
        <p>
          Keep reviewing on the free plan when pricing launches. We’ll publish usage limits before the
          change.
        </p>
      </article>
      <article>
        <small>By invitation</small>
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
    "What does confirmed mean?",
    "Runtime or interaction evidence supports the finding. A static warning alone doesn’t qualify. Check the evidence against the behavior you intended.",
  ],
  [
    "Can I review a backend service on its own?",
    "Infiniview supports browser-based web apps. The sample payments API is part of a web app with a billing page. A repository that can’t serve a supported app can be blocked.",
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
    "Your account moves to Free when pricing launches. Joining the waitlist doesn’t commit you to a paid plan.",
  ],
];
export function Faq() {
  return (
    <section className="grid section" id="faq">
      <h2>FAQ</h2>
      <div className="answers">
        {questions.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={19} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
export function Closing() {
  return (
    <section className="section closing" id="waitlist">
      <small>Early access</small>
      <h2>Bring your next pull request.</h2>
      <WaitlistForm id="join" />
    </section>
  );
}
