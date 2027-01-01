import { connection } from "next/server";
import { readSignupAvailability } from "@/lib/site/signup";
import { Plans, Faq, Closing } from "@/components/site/sections";
import { pageMetadata } from "@/lib/site/metadata";

export const metadata = pageMetadata(
  "/pricing",
  "Infiniview pricing · Free early access and plan details",
  "Early access to Infiniview is free for US adults. Your account moves to the Free plan at launch. Paid plans include CycloneDX export.",
  "Infiniview pricing. Free during early access",
);

export default async function Pricing() {
  await connection();
  const open = await readSignupAvailability();
  return (
    <main className="wrap pricing" id="main">
      <section className="section">
        <h1>Free during early access</h1>
        <Plans open={open} />
      </section>
      <Faq />
      <Closing open={open} />
    </main>
  );
}
