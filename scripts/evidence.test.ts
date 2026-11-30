// Run: npx tsx --test scripts/evidence.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("submit without --market exits non-zero before any request", () => {
  const r = spawnSync("npx", ["tsx", "scripts/evidence.ts", "submit", "--note", "x"], {
    encoding: "utf8",
    env: { ...process.env, DELPHI_API_ACCESS_KEY: "test", DELPHI_EVIDENCE_URL: "http://127.0.0.1:1" },
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Give --market 0x/);
  assert.doesNotMatch(r.stderr, /No answer/);
});
