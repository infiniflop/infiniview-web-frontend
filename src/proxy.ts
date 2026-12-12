import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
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
