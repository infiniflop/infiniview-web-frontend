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
  assert.ok(html.includes('href="/home"'));
  assert.doesNotMatch(html, /<link rel="canonical"/);
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.match(html, /<meta property="og:url" content="https:\/\/infiniview\.dev\/404"/);
  for (const network of ["og", "twitter"]) {
    assert.ok(html.includes(`"${network}:image" content="https://infiniview.dev/share/404.jpg?v=`));
  }
});

test("a missing pricing page fails social card generation before any writes", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "infiniview-og-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const output = join(cwd, "public");
  await mkdir(join(output, "share"), { recursive: true });
  await assert.rejects(
    promisify(execFile)(process.execPath, [resolve("scripts/render-og.mjs"), "--url", origin], { cwd }),
    /\/pricing.*404/,
  );
  const entries = await readdir(output, { recursive: true, withFileTypes: true });
  assert.deepEqual(entries.filter((entry) => entry.isFile()), []);
});
