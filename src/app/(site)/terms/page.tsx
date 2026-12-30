import Link from "next/link";
import { LegalDraft, draftMetadata } from "@/components/site/legal-draft";

export const metadata = draftMetadata("/terms",
  "Draft terms covering eligibility, authorized repository testing, account controls and billing for Infiniview early access.");

export default function Terms() {
  return (
    <LegalDraft path="/terms">
      <h2>Who can use Infiniview</h2>
      <p>Early access is by invitation only. You must be at least 18 and use the app from the United States. Joining the waitlist does not guarantee access. If you act for an organization, you must have authority to agree on its behalf.</p>
      <p>Use your own account. Protect your sign-in details, review permissions before connecting GitHub or an agent, and revoke access you no longer need. Tell support if someone else gains access.</p>

      <h2>Test only what you’re authorized to test</h2>
      <p>You need permission to submit the code, share it with the services described in our <Link prefetch href="/privacy">Privacy Notice</Link>, and run each check you select. Public visibility alone does not authorize active testing. Do not use Infiniview to target unrelated systems, bypass access controls, disrupt services or collect someone else’s data without permission.</p>
      <p>Infiniview may copy code into a temporary sandbox, install dependencies, build and run the app, and send code and results to AI providers. If you turn on automatic reviews, new pull requests and pushes can start scans without another prompt. Results posted to GitHub may be visible to others with access to the pull request.</p>
      <p>Active security and load testing require repository owner approval. Review the scope before you approve. Use test data and limited test credentials. Keep production connections, real customer data and unrelated secrets out of the test environment. A sandboxed app can still try to contact external services.</p>

      <h2>Your code and the results</h2>
      <p>You keep your rights in the material you provide. You give us permission to process it to provide the reviews and features you request. Your product improvement and scan feedback choices control additional uses described in the Privacy Notice.</p>
      <p>Reviews can miss problems or flag working code. A failed setup may leave only a code review. Check coverage, evidence and proposed changes before relying on them. A clean report does not certify security or compliance.</p>

      <h2>Plans and payments</h2>
      <p>Early access is free. At pricing launch, early access accounts move to Free. You only start a paid subscription if you choose it at checkout.</p>
      <p>When available, Pro covers one person and renews monthly until canceled. Check the price, applicable tax and scan limit before confirming in Stripe. Manual reviews, reruns and automatic reviews share the limit. When you reach it, more scans are blocked without overage charges.</p>
      <p>To manage a subscription, open Settings and choose Manage billing to visit the Stripe customer portal.</p>
      <p>[Confirm the cancellation steps, renewal cutoff, access after cancellation and refund policy before accepting payments.]</p>

      <h2>Ending access</h2>
      <p>You can disconnect integrations or delete your account in Settings. Confirmed deletion starts immediately. To remove saved improvement packages, you must also make a separate verified request. See the <Link prefetch href="/privacy#deletion">deletion instructions</Link>.</p>
      <p>[Confirm suspension and termination rules, rights in generated output, warranties, liability, governing law and dispute procedures before publication.]</p>
    </LegalDraft>
  );
}
