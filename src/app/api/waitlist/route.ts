import { createHash, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { EMAIL_RE, WAITLIST_UNAVAILABLE } from "@/lib/site/email";

// Neon HTTP driver works on the default Node.js (Fluid Compute) runtime.
// Prefer co-locating the Vercel project/function region with the Neon DB (e.g. iad1).

const MAX_BODY_BYTES = 2048;

function resolveResendFrom(raw?: string): string {
  // Check before trimming so even leading or trailing control characters are rejected.
  if (raw && !/\p{Cc}/u.test(raw)) {
    const sender = raw.trim();
    const email = sender.match(/^[^<>]+ <([^<>]+)>$/)?.[1] ?? sender;
    if (!/[<>,;]/.test(email) && EMAIL_RE.test(email)) return sender;
  }
  console.warn("Missing or invalid RESEND_FROM_EMAIL. Using the default waitlist sender.");
  return "Infiniview <updates@sys.infiniview.dev>";
}

// Best-effort abuse brake. State lives per warm function instance, so this blunts a single client
// hammering the endpoint but is NOT a durable limit: sustained abuse needs edge rate limiting
// (e.g. a Vercel WAF rate-limit rule on POST /api/waitlist) and/or a bot challenge.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 8;
const MAX_TRACKED = 5000; // distinct clients remembered at once
const hits = new Map<string, number[]>(); // insertion order = recency of the last accepted request

// Only the app can attest to upstream verification and consent. Never trust a
// client-supplied principal, forwarded address or user agent for this exemption.
function fromApp(headers: Headers) {
  const secret = process.env.INFINIVIEW_AGENT_WAITLIST_SECRET?.trim();
  const authorization = headers.get("authorization");
  if (!secret || secret.length < 32 || !authorization || headers.has("origin")) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorization);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function rateLimited(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  // Only accepted requests are recorded: a client that keeps hammering after a 429 cannot grow its
  // own history (it is capped at MAX_HITS) or make each check more expensive.
  if (recent.length >= MAX_HITS) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.delete(key); // re-insert so the Map stays ordered oldest → newest
  hits.set(key, recent);
  // Hard bound on memory: if a flood of distinct addresses fills the map, forget the stalest first.
  while (hits.size > MAX_TRACKED) {
    const oldest = hits.keys().next().value;
    if (oldest === undefined) break;
    hits.delete(oldest);
  }
  return false;
}

// Read at most MAX_BODY_BYTES: a request with no Content-Length (chunked) must not be buffered whole
// before the size check. Returns null once the limit is crossed and cancels the rest of the stream.
async function readLimited(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const fail = (error: string, status: number, headers?: HeadersInit) =>
  Response.json({ success: false, error }, { status, headers });

// anything but POST: a clean JSON 405 that says what is allowed
const notAllowed = () => fail("method_not_allowed", 405, { Allow: "POST, OPTIONS" });
export const GET = notAllowed;
export const PUT = notAllowed;
export const PATCH = notAllowed;
export const DELETE = notAllowed;

export async function POST(request: Request) {
  // Without hydration the browser posts a native form. Only accept those submissions
  // from this site, and never redirect with the address in the query string.
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  const format = mediaType === "application/x-www-form-urlencoded" ? "form"
    : mediaType === "application/json" ? "json" : null;
  // Next may use the internal listener address for request.url.
  const expectedOrigin = new URL(request.url).protocol + "//" + request.headers.get("host");
  const origin = request.headers.get("origin");
  if ((format === "form" || origin !== null) && origin !== expectedOrigin) {
    return fail("forbidden", 403);
  }
  const result = await register(request, format);
  if (format !== "form") return result;
  const message = result.ok
    ? "You’re on the early access list. We’ll be in touch."
    : result.status === 400
      ? "Enter a valid email address."
      : result.status === 503
        ? WAITLIST_UNAVAILABLE
        : "We couldn’t add you to the waitlist. Please try again later.";
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Infiniview | Early access</title><main><h1>Infiniview</h1><p>${message}</p><a href="/home#waitlist">Back to Infiniview</a></main><footer>© ${new Date().getUTCFullYear()} Infiniflop Labs · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></footer></html>`,
    {
      status: result.status,
      headers: { ...Object.fromEntries(result.headers), "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    },
  );
}

async function register(request: Request, format: "form" | "json" | null) {
  try {
    // On Vercel the platform sets these from the connection (a client-sent value is overwritten), so
    // they are safe to key on there. Behind a proxy that merely appends, the left-most
    // x-forwarded-for entry is client-controlled: do not rely on this limiter off-platform.
    const h = request.headers;
    const ip =
      h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const app = format === "json" && fromApp(h);
    if (!app && rateLimited("ip:" + ip)) return fail("rate_limited", 429, { "Retry-After": "600" });
    if (h.has("authorization") && !app) return fail("forbidden", 403);

    if (!format) return fail("unsupported_media_type", 415);
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
      return fail("payload_too_large", 413);
    }
    const raw = await readLimited(request);
    if (raw === null) return fail("payload_too_large", 413);

    let body: unknown;
    try {
      body = format === "form" ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw);
    } catch {
      return fail("invalid_json", 400);
    }

    const candidate =
      typeof body === "object" && body !== null && "email" in body
        ? (body as { email: unknown }).email
        : "";
    const email = typeof candidate === "string" ? candidate : "";

    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return fail("invalid_email", 400);
    }

    // A public request can attest to eligibility, never authorize account access.
    if (!app && (!body || typeof body !== "object" || !("consent" in body) ||
        body.consent !== (format === "form" ? "true" : true) ||
        !("country" in body) || body.country !== "US")) {
      return fail("us_waitlist_consent_required", 403);
    }

    // Shared app egress serves many people. Apply the same bounded window
    // per verified address, in addition to the app's distributed daily limit.
    if (app && rateLimited("app:" + createHash("sha256").update(email.toLowerCase()).digest("hex"))) {
      return fail("rate_limited", 429, { "Retry-After": "600" });
    }

    if (!process.env.DATABASE_URL) {
      return fail("waitlist_unavailable", 503);
    }
    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS waitlist (
      email text PRIMARY KEY,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
    const inserted = await sql`
      INSERT INTO waitlist (email) VALUES (${email})
      ON CONFLICT DO NOTHING RETURNING email
    `;
    if (!inserted.length) {
      return Response.json({ success: true, message: "already_registered" });
    }

    // A confirmation failure must not undo a successful registration.
    if (process.env.RESEND_API_KEY) {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(4000),
          body: JSON.stringify({
            from: resolveResendFrom(process.env.RESEND_FROM_EMAIL),
            to: [email],
            subject: "You’re on the Infiniview early access list",
            text: "Thanks for joining. We’ll email you when your invitation is ready.",
          }),
        });
        if (!response.ok) console.warn("Waitlist confirmation failed", response.status);
      } catch {
        console.warn("Waitlist confirmation unavailable");
      }
    }

    return Response.json({ success: true });
  } catch {
    return fail("server_error", 500);
  }
}
