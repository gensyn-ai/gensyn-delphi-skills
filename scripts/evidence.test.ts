// Run: npx tsx --test scripts/evidence.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("submit without --market exits non-zero before any request", () => {
  const r = spawnSync("npx", ["tsx", "scripts/evidence.ts", "submit", "--note", "x"], {
    encoding: "utf8",
    env: { ...process.env, DELPHI_API_ACCESS_KEY: "test", DELPHI_EVIDENCE_URL: "http://127.0.0.1:1" },
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Give --market 0x/);
  assert.doesNotMatch(r.stderr, /No answer/);
});

test("submit reads a UTF-16LE --note-file (Windows PowerShell >) as the same text as UTF-8", () => {
  const dir = mkdtempSync(join(tmpdir(), "evidence-note-"));
  const sentence = "Turnout was 42 percent.";
  const notes = {
    "utf16le-bom": Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(sentence, "utf16le")]),
    "utf8-bom": Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(sentence)]),
    utf8: Buffer.from(sentence),
  };
  for (const [name, bytes] of Object.entries(notes)) {
    const noteFile = join(dir, `${name}.txt`);
    const log = join(dir, `${name}.jsonl`);
    writeFileSync(noteFile, bytes);
    const r = spawnSync("npx", ["tsx", "scripts/evidence.ts", "submit", "--market", "0x1", "--note-file", noteFile], {
      encoding: "utf8",
      env: { ...process.env, DELPHI_API_ACCESS_KEY: "test", DELPHI_EVIDENCE_URL: "http://127.0.0.1:1", DELPHI_EVIDENCE_LOG: log },
    });
    assert.ok(existsSync(log), `${name}: no log line written; stderr:\n${r.stderr}`);
    assert.equal(JSON.parse(readFileSync(log, "utf8").trim()).note, sentence, name);
  }
});
