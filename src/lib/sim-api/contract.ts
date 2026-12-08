// Simulated API contract. Local-only: nothing here talks to a real backend.
//
// Run, finding, interaction-test, story and rerun-readiness shapes are re-exported from the /preview
// mock data, which is the only description of the backend contract the frontend currently has.
// Billing and Quantum Readiness have no frontend contract yet: their shapes below are PROVISIONAL
// placeholders so the UI states can be exercised, and must be replaced once the backend defines them.

import type {
  MockFinding,
  MockInteractionTest,
  MockOverviewStats,
  MockReview,
  ReadinessDiagnostics,
  ReadinessState,
  StoryInsights,
} from "@/components/preview/mock-data";

export type {
  MockFinding as Finding,
  MockInteractionTest as InteractionTest,
  MockOverviewStats as OverviewStats,
  MockReview as Run,
  ReadinessDiagnostics,
  StoryInsights,
};

export const SIM_SCENARIOS = [
  "default",
  "empty",
  "loading",
  "error",
  "allowance-used",
  "billing-trialing",
  "billing-past-due",
  "billing-canceled",
] as const;
export type SimScenario = (typeof SIM_SCENARIOS)[number];

export interface ApiError {
  error: { code: string; message: string };
}

// PROVISIONAL: usage allowance for the current billing period.
export interface Allowance {
  runsUsed: number;
  runsIncluded: number;
  resetsAt: string; // ISO 8601
}

export interface DashboardResponse {
  stats: MockOverviewStats;
  reviews: MockReview[];
  allowance: Allowance;
}

export interface RunListResponse {
  runs: MockReview[];
  total: number;
}

export interface RunDetailResponse {
  run: MockReview;
  findings: MockFinding[];
  interactionTests: MockInteractionTest[];
  story: StoryInsights | null;
  readiness: ReadinessDiagnostics | null;
}

export interface FindingListResponse {
  findings: MockFinding[];
  total: number;
}

export interface CreateRunResponse {
  run: MockReview;
}

// PROVISIONAL: Quantum Readiness report (cryptographic inventory vs. post-quantum safety).
export interface QuantumAsset {
  id: string;
  algorithm: string;
  usage: string;
  file: string;
  line: number;
  quantumSafe: boolean;
  recommendation: string;
}

export interface QuantumReadinessResponse {
  state: ReadinessState | "not_scanned";
  score: number | null; // 0-100, null when not scanned
  summary: string;
  scannedAt: string | null; // ISO 8601
  assets: QuantumAsset[];
}

// PROVISIONAL: billing account state.
export type BillingStatus = "free" | "trialing" | "active" | "past_due" | "canceled";

export interface BillingResponse {
  plan: "free" | "pro" | "team";
  status: BillingStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAt: string | null;
  allowance: Allowance;
}
