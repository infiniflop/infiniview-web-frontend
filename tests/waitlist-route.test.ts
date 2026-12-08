import { beforeEach, describe, expect, it, vi } from "vitest";

const sqlMock = vi.fn();
vi.mock("@neondatabase/serverless", () => ({ neon: vi.fn(() => sqlMock) }));

type Route = typeof import("@/app/api/waitlist/route");
let route: Route;

const post = (body: BodyInit | null, headers: Record<string, string> = {}, ip = "1.1.1.1") =>
  new Request("http://localhost/api/waitlist", {
    method: "POST",
    body,
    headers: { "content-type": "application/json", "x-real-ip": ip, ...headers },
  });

beforeEach(async () => {
  vi.resetModules(); // fresh in-memory rate-limit map per test
  sqlMock.mockReset().mockResolvedValue([]);
  process.env.DATABASE_URL = "postgres://simulated";
  route = await import("@/app/api/waitlist/route");
});

describe("POST /api/waitlist (simulated database, no network)", () => {
  it("200 success on a new address", async () => {
    const res = await route.POST(post(JSON.stringify({ email: "a@example.com" })));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(sqlMock).toHaveBeenCalledTimes(1);
  });

  it("200 already_registered on a unique violation (23505)", async () => {
    sqlMock.mockRejectedValue(Object.assign(new Error("dup"), { code: "23505" }));
    const res = await route.POST(post(JSON.stringify({ email: "a@example.com" })));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, message: "already_registered" });
  });

  it("500 server_error when the database fails", async () => {
    sqlMock.mockRejectedValue(new Error("connection refused"));
    const res = await route.POST(post(JSON.stringify({ email: "a@example.com" })));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ success: false, error: "server_error" });
  });

  it.each([
    ["empty body", ""],
    ["empty object", "{}"],
    ["null body", "null"],
    ["non-string email", JSON.stringify({ email: 42 })],
    ["empty email", JSON.stringify({ email: "" })],
    ["malformed email", JSON.stringify({ email: "nope" })],
    ["oversized email", JSON.stringify({ email: `${"a".repeat(250)}@b.co` })],
  ])("400 invalid_email for %s (and never touches the database)", async (_n, body) => {
    const res = await route.POST(post(body));
    // an empty string is not valid JSON; everything else is a JSON value with no usable email
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(body === "" ? "invalid_json" : "invalid_email");
    expect(sqlMock).not.toHaveBeenCalled();
  });

  it("400 invalid_json for a malformed body", async () => {
    const res = await route.POST(post("{not json"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("invalid_json");
  });

  it("415 for a non-JSON content type", async () => {
    const res = await route.POST(post(JSON.stringify({ email: "a@example.com" }), { "content-type": "text/plain" }));
    expect(res.status).toBe(415);
  });

  it("413 for an oversized body, declared or streamed", async () => {
    const big = JSON.stringify({ email: "a@example.com", pad: "x".repeat(3000) });
    expect((await route.POST(post(big, { "content-length": String(big.length) }))).status).toBe(413);
    expect((await route.POST(post(big))).status).toBe(413);
    expect(sqlMock).not.toHaveBeenCalled();
  });

  it("429 with Retry-After after 8 accepted requests from one client, other clients unaffected", async () => {
    const ok = JSON.stringify({ email: "a@example.com" });
    for (let i = 0; i < 8; i++) expect((await route.POST(post(ok, {}, "9.9.9.9"))).status).toBe(200);
    const limited = await route.POST(post(ok, {}, "9.9.9.9"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("600");
    expect((await limited.json()).error).toBe("rate_limited");
    expect((await route.POST(post(ok, {}, "8.8.8.8"))).status).toBe(200);
  });

  it.each(["GET", "PUT", "PATCH", "DELETE"] as const)("405 with Allow header for %s", async (m) => {
    const res = await route[m]();
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("POST, OPTIONS");
  });
});
