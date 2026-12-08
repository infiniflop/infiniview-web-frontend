// In-process stand-in for @neondatabase/serverless. Tests set globalThis.__fakeNeon.behavior to
// "ok" | "duplicate" | "error" and read globalThis.__fakeNeon.calls to see what was written.
const state = (globalThis.__fakeNeon ??= { behavior: "ok", calls: [], urls: [] });

export function neon(url) {
  state.urls.push(url);
  return async (strings, ...values) => {
    state.calls.push({ text: strings.join("?"), values });
    if (state.behavior === "duplicate") throw Object.assign(new Error("duplicate key"), { code: "23505" });
    if (state.behavior === "error") throw new Error("connection refused");
    return [];
  };
}
