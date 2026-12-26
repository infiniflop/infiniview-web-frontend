import assert from "node:assert/strict";
import test from "node:test";
import { EMAIL_RE } from "../src/lib/site/email.ts";

test("waitlist requires nonempty parts around dots in unquoted mailbox names", () => {
  const invalid = [".alex@example.com", "alex.@example.com", "alex..smith@example.com"];
  assert.deepEqual(invalid.filter((email) => EMAIL_RE.test(email)), []);
  assert.match("alex.smith+team@example.com", EMAIL_RE);
  assert.match('"alex..smith"@example.com', EMAIL_RE);
});
