// Pure request -> response simulator for the local simulated API. No I/O, no real backend calls.
// The route handler at src/app/api/sim/[...path]/route.ts is a thin adapter over `simulate`.

import {
  MOCK_FINDINGS,
  MOCK_OVERVIEW_STATS,
  MOCK_REVIEWS,
  findReview,
  findingsForReview,
  interactionTestsForReview,
  readinessForReview,
  storyForReview,
} from "@/components/preview/mock-data";
import {
  SIM_SCENARIOS,
  type Allowance,
  type ApiError,
  type BillingResponse,
  type CreateRunResponse,
  type DashboardResponse,
  type FindingListResponse,
  type QuantumReadinessResponse,
  type RunDetailResponse,
  type RunListResponse,
  type SimScenario,
} from "@/lib/sim-api/contract";

export const DEFAULT_LOADING_DELAY_MS = 3000;
export const MAX_DELAY_MS = 30000;

export interface SimRequest {
  method: string;
  path: string[]; // segments after /api/sim
  query: URLSearchParams;
  scenario: SimScenario;
}

export interface SimResponse {
  status: number;
  body: unknown;
  delayMs: number;
}

export function parseScenario(value: string | null | undefined): SimScenario | null {
  if (!value) return "default";
  return (SIM_SCENARIOS as readonly string[]).includes(value) ? (value as SimScenario) : null;
}

// Requested artificial latency: `loading` defaults to DEFAULT_LOADING_DELAY_MS, any scenario accepts
// an explicit `delayMs` (clamped to [0, MAX_DELAY_MS]).
export function resolveDelay(scenario: SimScenario, raw: string | null): number {
  const parsed = raw === null ? NaN : Number(raw);
  if (Number.isFinite(parsed)) return Math.min(Math.max(Math.round(parsed), 0), MAX_DELAY_MS);
  return scenario === "loading" ? DEFAULT_LOADING_DELAY_MS : 0;
}

const PERIOD_END = "2027-01-01T00:00:00.000Z";

function allowanceFor(scenario: SimScenario): Allowance {
  if (scenario === "empty") return { runsUsed: 0, runsIncluded: 25, resetsAt: PERIOD_END };
  if (scenario === "allowance-used") return { runsUsed: 25, runsIncluded: 25, resetsAt: PERIOD_END };
  if (scenario === "billing-trialing") return { runsUsed: 3, runsIncluded: 10, resetsAt: PERIOD_END };
  return { runsUsed: 18, runsIncluded: 25, resetsAt: PERIOD_END };
}

function billingFor(scenario: SimScenario): BillingResponse {
  const allowance = allowanceFor(scenario);
  switch (scenario) {
    case "empty":
      return { plan: "free", status: "free", trialEndsAt: null, currentPeriodEnd: null, cancelAt: null, allowance };
    case "billing-trialing":
      return { plan: "pro", status: "trialing", trialEndsAt: "2026-12-22T00:00:00.000Z", currentPeriodEnd: null, cancelAt: null, allowance };
    case "billing-past-due":
      return { plan: "pro", status: "past_due", trialEndsAt: null, currentPeriodEnd: PERIOD_END, cancelAt: null, allowance };
    case "billing-canceled":
      return { plan: "pro", status: "canceled", trialEndsAt: null, currentPeriodEnd: PERIOD_END, cancelAt: PERIOD_END, allowance };
    default:
      return { plan: "pro", status: "active", trialEndsAt: null, currentPeriodEnd: PERIOD_END, cancelAt: null, allowance };
  }
}

const QUANTUM_READINESS: QuantumReadinessResponse = {
  state: "warning",
  score: 62,
  summary:
    "Two key-exchange paths still rely on classical algorithms with no post-quantum hybrid. Symmetric and hashing primitives are already quantum-resistant.",
  scannedAt: "2026-12-08T17:40:00.000Z",
  assets: [
    {
      id: "qa_01",
      algorithm: "RSA-2048",
      usage: "JWT signing",
      file: "lib/auth/jwt.ts",
      line: 14,
      quantumSafe: false,
      recommendation: "Plan migration to ML-DSA (FIPS 204) or a hybrid signature scheme.",
    },
    {
      id: "qa_02",
      algorithm: "ECDH P-256",
      usage: "Service-to-service TLS key exchange",
      file: "deploy/envoy.yaml",
      line: 88,
      quantumSafe: false,
      recommendation: "Enable the X25519MLKEM768 hybrid key-exchange group.",
    },
    {
      id: "qa_03",
      algorithm: "AES-256-GCM",
      usage: "Data-at-rest encryption",
      file: "services/vault/encrypt.ts",
      line: 31,
      quantumSafe: true,
      recommendation: "No change needed.",
    },
    {
      id: "qa_04",
      algorithm: "SHA-256",
      usage: "Webhook payload signatures",
      file: "routes/webhooks.ts",
      line: 22,
      quantumSafe: true,
      recommendation: "No change needed.",
    },
  ],
};

const QUANTUM_NOT_SCANNED: QuantumReadinessResponse = {
  state: "not_scanned",
  score: null,
  summary: "No Quantum Readiness scan has run for this workspace yet.",
  scannedAt: null,
  assets: [],
};

function ok(body: unknown, status = 200): Omit<SimResponse, "delayMs"> {
  return { status, body };
}

function fail(status: number, code: string, message: string): Omit<SimResponse, "delayMs"> {
  const body: ApiError = { error: { code, message } };
  return { status, body };
}

function route(req: SimRequest): Omit<SimResponse, "delayMs"> {
  const { method, path, query, scenario } = req;
  const [resource, id, sub, ...rest] = path;
  const empty = scenario === "empty";

  if (scenario === "error") {
    return fail(500, "internal_error", "Simulated server error.");
  }
  if (rest.length > 0) return fail(404, "not_found", "Unknown simulated endpoint.");

  if (resource === "dashboard" && !id) {
    if (method !== "GET") return fail(405, "method_not_allowed", "Use GET.");
    const body: DashboardResponse = empty
      ? { stats: { totalRuns: 0, uniqueVulnerabilitiesFound: 0 }, reviews: [], allowance: allowanceFor(scenario) }
      : { stats: MOCK_OVERVIEW_STATS, reviews: MOCK_REVIEWS, allowance: allowanceFor(scenario) };
    return ok(body);
  }

  if (resource === "runs" && !id) {
    if (method === "GET") {
      const runs = empty ? [] : MOCK_REVIEWS;
      const body: RunListResponse = { runs, total: runs.length };
      return ok(body);
    }
    if (method === "POST") {
      if (scenario === "allowance-used") {
        return fail(402, "allowance_exhausted", "Run allowance for this billing period is used up.");
      }
      if (scenario === "billing-past-due") {
        return fail(402, "payment_required", "Billing is past due. Update the payment method to start runs.");
      }
      if (scenario === "billing-canceled") {
        return fail(403, "subscription_inactive", "The subscription is canceled.");
      }
      const body: CreateRunResponse = {
        run: {
          id: "rv_sim_new",
          name: null,
          repoFullName: query.get("repo") ?? "acme/web-app",
          branch: query.get("branch") ?? "main",
          status: "pending",
          summary: null,
          findingsCount: { critical: 0, high: 0, medium: 0, low: 0 },
          passedTests: 0,
          totalTests: 0,
          durationMin: null,
          startedAgo: "queued",
        },
      };
      return ok(body, 202);
    }
    return fail(405, "method_not_allowed", "Use GET or POST.");
  }

  if (method !== "GET") return fail(405, "method_not_allowed", "Use GET.");

  if (resource === "runs" && id) {
    const run = empty ? undefined : findReview(id);
    if (!run) return fail(404, "run_not_found", `No run with id ${id}.`);
    if (sub === "readiness") {
      const readiness = readinessForReview(id);
      return readiness ? ok(readiness) : fail(404, "readiness_unavailable", "Run has no readiness diagnostics yet.");
    }
    if (sub) return fail(404, "not_found", "Unknown simulated endpoint.");
    const body: RunDetailResponse = {
      run,
      findings: findingsForReview(id),
      interactionTests: interactionTestsForReview(id),
      story: storyForReview(id) ?? null,
      readiness: readinessForReview(id) ?? null,
    };
    return ok(body);
  }

  if (resource === "findings" && !sub) {
    if (id) {
      const finding = empty ? undefined : MOCK_FINDINGS.find((f) => f.id === id);
      return finding ? ok(finding) : fail(404, "finding_not_found", `No finding with id ${id}.`);
    }
    const severity = query.get("severity");
    const reviewId = query.get("reviewId");
    const findings = (empty ? [] : MOCK_FINDINGS).filter(
      (f) => (!severity || f.severity === severity) && (!reviewId || f.reviewId === reviewId),
    );
    const body: FindingListResponse = { findings, total: findings.length };
    return ok(body);
  }

  if (resource === "quantum-readiness" && !id) {
    return ok(empty ? QUANTUM_NOT_SCANNED : QUANTUM_READINESS);
  }

  if (resource === "billing" && !id) {
    return ok(billingFor(scenario));
  }

  return fail(404, "not_found", "Unknown simulated endpoint.");
}

export function simulate(req: SimRequest): SimResponse {
  return { ...route(req), delayMs: resolveDelay(req.scenario, req.query.get("delayMs")) };
}
