// Smoke-checks the local simulated API against a running dev server (`pnpm dev`).
// Usage: pnpm sim:check [baseUrl]   (default http://localhost:3100)
// Only talks to the local server; never a real backend.

const base = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  console.error(`Refusing non-local base URL: ${base}`);
  process.exit(2);
}

let failures = 0;
async function check(label, path, init, expect) {
  const started = Date.now();
  const res = await fetch(`${base}/api/sim/${path}`, init);
  const body = await res.json();
  const ms = Date.now() - started;
  const problems = [];
  if (res.status !== expect.status) problems.push(`status ${res.status} != ${expect.status}`);
  if (expect.test && !expect.test(body)) problems.push(`body check failed: ${JSON.stringify(body).slice(0, 160)}`);
  if (expect.minMs && ms < expect.minMs) problems.push(`took ${ms}ms < ${expect.minMs}ms`);
  if (problems.length) failures++;
  console.log(`${problems.length ? "FAIL" : "ok  "} ${label} (${res.status}, ${ms}ms)${problems.length ? " - " + problems.join("; ") : ""}`);
}

const POST = { method: "POST" };
const err = (code) => (b) => b.error?.code === code;

await check("dashboard default", "dashboard", undefined, { status: 200, test: (b) => b.reviews.length > 0 && b.stats.totalRuns > 0 });
await check("dashboard empty", "dashboard?scenario=empty", undefined, { status: 200, test: (b) => b.reviews.length === 0 && b.stats.totalRuns === 0 });
await check("dashboard error", "dashboard?scenario=error", undefined, { status: 500, test: err("internal_error") });
await check("dashboard loading", "dashboard?scenario=loading&delayMs=800", undefined, { status: 200, minMs: 750, test: (b) => b.reviews.length > 0 });
await check("dashboard via header", "dashboard", { headers: { "x-sim-scenario": "empty" } }, { status: 200, test: (b) => b.reviews.length === 0 });
await check("dashboard allowance-used", "dashboard?scenario=allowance-used", undefined, { status: 200, test: (b) => b.allowance.runsUsed === b.allowance.runsIncluded });
await check("unknown scenario", "dashboard?scenario=nope", undefined, { status: 400, test: err("unknown_scenario") });
await check("runs list", "runs", undefined, { status: 200, test: (b) => b.total === b.runs.length && b.total > 0 });
await check("run view completed", "runs/rv_01", undefined, { status: 200, test: (b) => b.run.status === "completed" && b.findings.length > 0 && b.story && b.readiness });
await check("run view in-progress", "runs/rv_03", undefined, { status: 200, test: (b) => b.run.status === "in-progress" && b.findings.length === 0 && b.readiness === null });
await check("run view failed", "runs/rv_05", undefined, { status: 200, test: (b) => b.run.status === "failed" && b.readiness.state === "blocked" });
await check("run view missing", "runs/rv_nope", undefined, { status: 404, test: err("run_not_found") });
await check("run readiness", "runs/rv_02/readiness", undefined, { status: 200, test: (b) => b.state === "warning" });
await check("run readiness missing", "runs/rv_03/readiness", undefined, { status: 404, test: err("readiness_unavailable") });
await check("findings all", "findings", undefined, { status: 200, test: (b) => b.total === b.findings.length && b.total > 0 });
await check("findings filtered", "findings?severity=critical&reviewId=rv_01", undefined, { status: 200, test: (b) => b.total === 2 && b.findings.every((f) => f.severity === "critical") });
await check("findings empty", "findings?scenario=empty", undefined, { status: 200, test: (b) => b.total === 0 });
await check("finding detail", "findings/fd_01", undefined, { status: 200, test: (b) => b.id === "fd_01" && Array.isArray(b.attackPath) });
await check("finding missing", "findings/fd_nope", undefined, { status: 404, test: err("finding_not_found") });
await check("quantum readiness", "quantum-readiness", undefined, { status: 200, test: (b) => b.state === "warning" && b.assets.some((a) => !a.quantumSafe) });
await check("quantum not scanned", "quantum-readiness?scenario=empty", undefined, { status: 200, test: (b) => b.state === "not_scanned" && b.score === null });
await check("quantum error", "quantum-readiness?scenario=error", undefined, { status: 500, test: err("internal_error") });
await check("billing active", "billing", undefined, { status: 200, test: (b) => b.status === "active" });
await check("billing free", "billing?scenario=empty", undefined, { status: 200, test: (b) => b.status === "free" && b.plan === "free" });
await check("billing trialing", "billing?scenario=billing-trialing", undefined, { status: 200, test: (b) => b.status === "trialing" && b.trialEndsAt });
await check("billing past due", "billing?scenario=billing-past-due", undefined, { status: 200, test: (b) => b.status === "past_due" });
await check("billing canceled", "billing?scenario=billing-canceled", undefined, { status: 200, test: (b) => b.status === "canceled" && b.cancelAt });
await check("billing allowance-used", "billing?scenario=allowance-used", undefined, { status: 200, test: (b) => b.allowance.runsUsed >= b.allowance.runsIncluded });
await check("create run", "runs?repo=acme/infra", POST, { status: 202, test: (b) => b.run.status === "pending" && b.run.repoFullName === "acme/infra" });
await check("create run allowance-used", "runs?scenario=allowance-used", POST, { status: 402, test: err("allowance_exhausted") });
await check("create run past due", "runs?scenario=billing-past-due", POST, { status: 402, test: err("payment_required") });
await check("create run canceled", "runs?scenario=billing-canceled", POST, { status: 403, test: err("subscription_inactive") });
await check("POST to read-only", "dashboard", POST, { status: 405, test: err("method_not_allowed") });
await check("unknown endpoint", "nope", undefined, { status: 404, test: err("not_found") });

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
