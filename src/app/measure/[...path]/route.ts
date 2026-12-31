// External rewrites would forward first-party cookies. Forward only SDK data
// to fixed ingestion endpoints, never session, authorization or response cookies.
async function forward(request: Request) {
  const url = new URL(request.url);
  const path = url.pathname.slice("/measure".length);
  const token = process.env.NEXT_PUBLIC_POSTHOG_TOKEN;
  const host = process.env.POSTHOG_HOST;
  if (!token?.startsWith("phc_") || !host || !/^https:\/\/(us|eu)\.i\.posthog\.com$/.test(host))
    return new Response(null, { status: 404 });
  if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1")
    return new Response(null, { status: 204 });
  const config = path === "/array/" + token + "/config" || path === "/array/" + token + "/config.json";
  if (config ? request.method !== "GET" : request.method !== "POST" || !/^\/(i\/v0\/e|e|s|flags|batch)\/?$/.test(path))
    return new Response(null, { status: 404 });
  const upstream = config ? host.replace(".i.", "-assets.i.") : host;
  const result = await fetch(upstream + path.replace(/\/$/, "") + (config ? "" : "/") + url.search, {
    method: request.method,
    redirect: "error",
    headers: { "content-type": request.headers.get("content-type") ?? "application/json" },
    body: config ? undefined : await request.arrayBuffer(),
    cache: "no-store",
  });
  return new Response(result.body, {
    status: result.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export { forward as GET, forward as POST };
