import "../skylight.css";
import { Plans, Faq, Closing } from "@/components/site/sections";
const description = "Join early access at no cost. Early Access becomes Free when pricing launches.";
export const metadata = {
  title: "Pricing",
  description,
  alternates: { canonical: "/pricing" },
  openGraph: { title: "Pricing | Infiniview", url: "/pricing", description },
  twitter: { card: "summary_large_image", description },
};
export default function Pricing() {
  return (
    <main className="wrap pricing" id="main">
      <section className="section">
        <small>Pricing</small>
        <h1>Start with early access.</h1>
        <Plans />
      </section>
      <Faq />
      <Closing />
    </main>
  );
}
