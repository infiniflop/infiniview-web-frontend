# Infiniview legal draft review

These drafts are for owner and counsel review. Both use noindex and nofollow, stay out of the sitemap and have no links from the public landing page. Those choices do not restrict access to a deployment. Keep this branch separate until the documents have been approved. Do not treat these drafts as the app’s recorded legal version.

## Sources for the drafts

Checked against Infiniview app commit `d7b52892140a0791aa7d6883274078086d1bd269` and website base `a6eac9d`. The code describes possible processing. It does not prove which optional features run in production.

| Topic | Evidence |
| --- | --- |
| Brand, operator and contact | App `docs/ops/business-entity-and-account-deletion-status.md` distinguishes the brand from a contracting party. `lib/beta/support.ts` confirms only the support inbox. |
| Eligibility and version | App `lib/beta/location.ts`, `lib/beta/eligibility-copy.ts` and `docs/ops/us-invite-beta.md`. The app records legal version 2026-10-18. Align document dates, acceptance and reattestation versions before rollout. |
| Waitlist, cookies and analytics | Website `src/app/api/waitlist/route.ts`, `src/proxy.ts`, `src/app/layout.tsx` and `src/components/site/navigation.tsx`. App `components/settings/PreferenceSections.tsx`. |
| Repository testing, recording and providers | App `docs/owner-decisions.md`, `docs/ops/data-policy-review-packet.md` §4, `lib/llm/model-policy.ts`, `lib/llm/routing/lyber-transport.ts` and `lib/product-improvement-video-retention.ts`. Verify actual recipients, transfers, logs, contracts, backups and provider use of inputs. |
| Improvement and feedback | App `lib/product-improvement-policy.ts`, `lib/product-improvement-backend-readiness.ts`, `lib/product-improvement-feedback.ts` and `lib/product-improvement-video-retention.ts`. Confirm deployment gates, defaults, exclusions and recording choice. |
| Retention and deletion | App `lib/operational-retention/policy.ts`, `lib/operational-retention/activation.ts` and `lib/account-deletion/inventory.ts`. Approval of the schedule and deployment of automated cleanup are separate. Confirm execution and external provider schedules. |
| Billing | App `components/settings/BillingControls.tsx`, `app/api/billing/checkout/route.ts` and `docs/ops/stripe-billing.md`. Verify checkout and portal settings before offering subscriptions. |

## Review before publication

Resolve every bracketed item. Verify operator identity, legal and privacy contacts, dates, contract terms, cancellation, applicable jurisdiction and notices. Check whether additional disclosures, request channels, appeals, opt-outs, or account controls are required. Validate the published URLs and consent prompts together.

Use the [FTC information protection guide](https://www.ftc.gov/business-guidance/resources/protecting-personal-information-guide-business) to review collection and retention. Review online renewals against the [FTC’s Restore Online Shoppers’ Confidence Act reference](https://www.ftc.gov/legal-library/browse/statutes/restore-online-shoppers-confidence-act). The [California Attorney General’s privacy guidance](https://oag.ca.gov/privacy/ccpa) describes rights and applicability criteria for one state. No determination about statutory coverage or exemptions is implied.
