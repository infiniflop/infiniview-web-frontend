import { Plans, Faq, Closing } from "@/components/site/sections";
import { pageMetadata } from "@/lib/site/metadata";

export const metadata = pageMetadata(
  "/pricing",
  "Infiniview pricing · Free during early access by invitation",
  "Join the waitlist for free early access to Infiniview. Accounts move to Free when pricing launches. Joining doesn’t commit you to a paid plan.",
  "Infiniview pricing. Free during early access",
);

export default function Pricing() {
  return (
    <main className="wrap pricing" id="main">
      <section className="section">
        <h1>Free during early access</h1>
        <Plans />
      </section>
      <Faq />
      <Closing />
    </main>
  );
}
