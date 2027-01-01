import Link from "next/link";
import { connection } from "next/server";
import { readSignupAvailability } from "@/lib/site/signup";
import { LegalPage, legalMetadata } from "@/components/site/legal";

export const metadata = legalMetadata("/privacy",
  "How Infiniview handles account information, source code, recordings, optional improvement data and deletion requests.");

export default async function Privacy() {
  await connection();
  const open = await readSignupAvailability();
  return (
    <LegalPage path="/privacy">
      <h2>What we collect and why</h2>
      <p>This notice covers the website, waitlist and app. Early access is {open ? "" : "invitation only, "}for adults 18 or older in the United States.</p>
      <p><strong>Website and waitlist.</strong> We use your email and signup time to manage the waitlist and send updates. We use IP addresses to limit abuse. The site can collect traffic statistics through Vercel Analytics. The public demo uses sample data.</p>
      <p><strong>Account.</strong> When you sign in with Google or GitHub, Infiniview receives the account identifier, name and email address that provider shares. We use them to create and secure your account. We use GitHub account and installation details, permissions, IP-based country checks and age confirmations to manage access. We record your confirmation and the version you saw. The age check asks for confirmation, not a birthday or ID document.</p>
      <p>Infiniview&apos;s use and transfer of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.</p>
      <p><strong>Cookies.</strong> The app uses session cookies for sign-in. A separate cookie called <code>iv_signed_in</code> tells the website when to offer or open the dashboard. It cannot sign you in. You can still visit <Link prefetch href="/home">the homepage</Link>.</p>
      <p><strong>Reviews.</strong> We process repository files and history, pull request details, configuration, test credentials you provide, prompts, logs, screenshots, recordings, findings and usage records to run checks, show evidence, track limits and troubleshoot problems. These materials can include details about contributors or people whose data appears in your app.</p>
      <p><strong>Recordings.</strong> Approved browser tests may capture short silent clips. Masking can miss sensitive information, especially ordinary page text. Use test data. Clips used for analysis are temporary unless separately retained for improvement.</p>
      <p><strong>Support and billing.</strong> We use messages and scan feedback to investigate issues. Paid subscriptions are not offered during early access. If subscriptions become available, we will show the terms before checkout. Stripe will handle checkout and we will use customer and subscription identifiers, payment status and billing periods to manage your plan.</p>

      <h2>Who processes the data</h2>
      <p>Depending on the features you use, WorkOS handles sign-in, GitHub connects repositories and displays results, Daytona hosts test environments and Inngest coordinates scans. Vercel hosts the service. PostgreSQL stores records, Cloudflare R2 stores files, and Resend delivers email.</p>
      <p>AI providers can receive prompts, code excerpts, test output and visual evidence. Routing can use Vercel AI Gateway with OpenAI, Anthropic, Google or Subquadratic, or send requests directly to Lyber. Video analysis can use Google. Turning off improvement sharing does not stop processing needed for your review.</p>
      <p>Optional research can send search terms to Exa. Advisory checks can query package or vulnerability identifiers against public databases. Where enabled, PostHog uses a shared cookie to link visits across this site, the docs and the app to your account after sign-in. It receives account and organization identifiers, plan, usage, scan metrics, clicks and masked session replays. We mask inputs, text and page attributes and honor Do Not Track and Global Privacy Control. You can change app analytics in Settings.</p>

      <h2>Product improvement and training</h2>
      <p>Sharing is off by default. You can opt in during onboarding or in Settings. When saving is enabled, sharing can include code and scan data from manual and automatic reviews of repositories you personally own. Organization repositories are excluded. Recording retention requires a separate choice.</p>
      <p>Choosing “Send feedback and share scan data” separately authorizes a package for that scan, even when account-wide sharing is off. It can include your rating, comment, results, diagnostics and available source. It does not change your account-wide choice.</p>
      <p>Authorized staff may use saved packages for quality checks, research and possible training of Infiniview’s own models or algorithms. The program excludes training third-party models. Choosing Keep private stops future automatic sharing. It does not remove existing packages or reverse previous training.</p>

      <h2>How long we keep records</h2>
      <p>We generally keep account information, repository connections, review results, feedback and usage history for the life of your account unless removed earlier. Archiving a review hides it from active reviews. Sandboxes and live browser frames are temporary.</p>
      <p>Our retention schedule calls for 30 days for GitHub delivery records, 90 days after last use for cached code graphs, 180 days for scan telemetry, 12 months for closed invitations, 13 months for scan allowance records, three years for operator audit events and seven years for closed privacy request and deletion records.</p>

      <h2 id="deletion">Deletion and privacy requests</h2>
      <p>Confirming account deletion in Settings immediately starts removal without a grace period. Access ends and active scans are canceled. Cleanup removes ordinary account data, connections, credentials, scans and artifacts. Limited accounting, audit, consent and deletion records can remain. Copies already exported or posted elsewhere may remain there.</p>
      <p><strong>Improvement packages have no automatic expiry and survive account deletion.</strong> Request their deletion separately in Settings or use the separate request offered after closure. We verify your identity before removing accessible packages. Provider backups can follow a separate schedule.</p>
    </LegalPage>
  );
}
