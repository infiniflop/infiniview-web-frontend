// Local simulated API. Serves fixture data only; it never calls a real backend.
// Enabled under `next dev`, or with INFINIVIEW_SIM_API=1 for a local `next start`. Otherwise 404.
// Pick a scenario with `?scenario=<name>` or the `x-sim-scenario` header; see docs/sim-api.md.

import type { NextRequest } from "next/server";
import { SIM_SCENARIOS } from "@/lib/sim-api/contract";
import { parseScenario, simulate } from "@/lib/sim-api/simulate";

function enabled(): boolean {
  return process.env.NODE_ENV === "development" || process.env.INFINIVIEW_SIM_API === "1";
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || signal.aborted) return resolve();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

// Same shape as the generated RouteContext<"/api/sim/[...path]">, spelled out so typechecking does not
// depend on `next dev`/`next typegen` having generated the route types first.
async function handle(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const headers = { "cache-control": "no-store", "x-simulated": "1" };
  if (!enabled()) {
    return Response.json({ error: { code: "not_found", message: "Not found." } }, { status: 404, headers });
  }
  const { path } = await ctx.params;
  const query = request.nextUrl.searchParams;
  const scenario = parseScenario(query.get("scenario") ?? request.headers.get("x-sim-scenario"));
  if (!scenario) {
    return Response.json(
      { error: { code: "unknown_scenario", message: `Scenario must be one of: ${SIM_SCENARIOS.join(", ")}.` } },
      { status: 400, headers },
    );
  }
  const res = simulate({ method: request.method, path, query, scenario });
  await wait(res.delayMs, request.signal);
  return Response.json(res.body, { status: res.status, headers: { ...headers, "x-sim-scenario": scenario } });
}

export const GET = handle;
export const POST = handle;
