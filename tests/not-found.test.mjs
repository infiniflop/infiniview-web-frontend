import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import next from "next";

const app = next({ dev: false });
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
  if (req.url === "/pricing") req.url = "/missing";
  return handle(req, res);
});
let origin;

before(async () => {
  await app.prepare();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await app.close();
});

test("404s have a distinct title and do not advertise the homepage URL or cards", async () => {
  const response = await fetch(origin + "/missing");
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.match(html.match(/<title>([^<]*)<\/title>/)?.[1], /^Page not found\b/i);
  assert.equal(html.match(/<link rel="canonical"|<meta property="og:url"/)?.[0], undefined);
  assert.equal(html.match(/<meta (?:property="og|name="twitter):image"/)?.[0], undefined);
});

test("a missing pricing page fails social card generation before any writes", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "infiniview-og-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const output = join(cwd, "src/app");
  await mkdir(join(output, "(site)/pricing"), { recursive: true });
  await assert.rejects(
    promisify(execFile)(process.execPath, [resolve("scripts/render-og.mjs"), "--url", origin], { cwd }),
    /\/pricing.*404/,
  );
  const entries = await readdir(output, { recursive: true, withFileTypes: true });
  assert.deepEqual(entries.filter((entry) => entry.isFile()), []);
});
