// Resolve hooks for the contract tests: map the "@/" alias to src/, add the .ts extension Next
// resolves implicitly, and swap the Neon driver for an in-process fake so no test can reach a database.
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const fakeNeon = pathToFileURL(path.join(import.meta.dirname, "fake-neon.mjs")).href;

export async function resolve(specifier, context, next) {
  if (specifier === "@neondatabase/serverless") return { url: fakeNeon, shortCircuit: true };
  if (specifier.startsWith("@/")) {
    const file = path.join(root, "src", specifier.slice(2));
    return next(pathToFileURL(/\.[cm]?[jt]sx?$/.test(file) ? file : `${file}.ts`).href, context);
  }
  return next(specifier, context);
}
