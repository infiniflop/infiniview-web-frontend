# Simulated API (local only)

`/api/sim/*` serves fixture responses so frontend states can be tested near-live without a backend.
It never calls a real API. It is on under `pnpm dev` and returns 404 in production builds unless
`INFINIVIEW_SIM_API=1` is set (for a local `next start` only — do not set it on a deployment).

Code: `src/lib/sim-api/contract.ts` (types), `src/lib/sim-api/simulate.ts` (pure simulator),
`src/app/api/sim/[...path]/route.ts` (adapter). Data comes from `src/components/preview/mock-data.ts`.

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/api/sim/dashboard` | `{ stats, reviews, allowance }` |
| GET | `/api/sim/runs` | `{ runs, total }` |
| POST | `/api/sim/runs?repo=&branch=` | `202 { run }` (pending), or 402/403 per billing scenario |
| GET | `/api/sim/runs/:id` | `{ run, findings, interactionTests, story, readiness }` |
| GET | `/api/sim/runs/:id/readiness` | rerun readiness diagnostics, or 404 `readiness_unavailable` |
| GET | `/api/sim/findings?severity=&reviewId=` | `{ findings, total }` |
| GET | `/api/sim/findings/:id` | one finding |
| GET | `/api/sim/quantum-readiness` | Quantum Readiness report |
| GET | `/api/sim/billing` | billing account + allowance |

Errors use `{ error: { code, message } }`.

Run states come from the fixture runs: `rv_01` completed (rich story + readiness), `rv_02` readiness
warning, `rv_03` in progress, `rv_05` failed (readiness blocked), `rv_06` pending.

## Scenarios

Pass `?scenario=<name>` or an `x-sim-scenario: <name>` header. Any request also accepts
`?delayMs=<n>` (0–30000) to simulate latency.

| Scenario | Effect |
| --- | --- |
| `default` | Fixture data, active Pro plan |
| `empty` | No runs or findings, Quantum Readiness `not_scanned`, free plan |
| `loading` | Default data after a 3 s delay (or `delayMs`) |
| `error` | Every endpoint returns 500 `internal_error` |
| `allowance-used` | Allowance at its limit; `POST /runs` returns 402 `allowance_exhausted` |
| `billing-trialing` | Trial plan with `trialEndsAt` |
| `billing-past-due` | `past_due`; `POST /runs` returns 402 `payment_required` |
| `billing-canceled` | `canceled` with `cancelAt`; `POST /runs` returns 403 `subscription_inactive` |

## Contract caveat

Run, finding, interaction-test, story and rerun-readiness shapes reuse the `/preview` mock types, the
only contract the frontend currently defines. **Billing, allowance and Quantum Readiness shapes are
provisional placeholders**: nothing in the frontend defines them yet. Replace them when the backend
contract exists.

## Check

```sh
pnpm dev          # in one terminal
pnpm sim:check    # 34 local checks against http://localhost:3100
```
