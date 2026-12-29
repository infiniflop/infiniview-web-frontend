import { Plans, Faq, Closing } from "@/components/site/sections";
import { pageMetadata } from "@/lib/site/metadata";

export const metadata = pageMetadata(
  "/pricing",
  "Pricing and free early access for Infiniview reviews",
  "Join the waitlist for free, invitation-only access to Infiniview. Your account moves to the Free plan when pricing launches, with no payment details required.",
  "Infiniview: Start with early access.",
);

export default function Pricing() {
  return (
    <main className="wrap pricing" id="main">
      <section className="section">
        <h1>Start with early access.</h1>
        <Plans />
      </section>
      <Faq />
      <Closing />
    </main>
  );
}
