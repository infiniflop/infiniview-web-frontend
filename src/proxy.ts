import { NextRequest, NextResponse } from "next/server";
import { DASHBOARD_URL, hasDashboardHint } from "./lib/site/url";

export function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname === "/" &&
    (request.method === "GET" || request.method === "HEAD") &&
    hasDashboardHint(request.headers.get("host"), request.cookies.get("iv_signed_in")?.value)
  ) {
    return NextResponse.redirect(DASHBOARD_URL, {
      status: 307,
      headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
    });
  }

  const nonce = btoa(crypto.randomUUID());
  const policy = `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`;
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(
    "Content-Security-Policy",
    policy +
      "; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'self' https://infiniview.dev https://*.infiniview.dev",
  );
  return response;
}
export const config = { matcher: ["/((?!api/|_next/|.*\\..*).*)"] };
