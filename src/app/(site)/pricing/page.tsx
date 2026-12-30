import { Plans, Faq, Closing } from "@/components/site/sections";
import { pageMetadata } from "@/lib/site/metadata";

export const metadata = pageMetadata(
  "/pricing",
  "Infiniview pricing · Free early access and plan details",
  "Join the waitlist for free early access to Infiniview. Your account moves to the Free plan at launch. Paid plans include CycloneDX export.",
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
