import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync,
  unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./sync-standards.sh", import.meta.url));

function fixture(t) {
  const project = mkdtempSync(join(tmpdir(), "standards test "));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const dest = join(project, "docs", "standards");
  function run(status, ...args) {
    const result = spawnSync(script, [project, ...args], { cwd: project, encoding: "utf8" });
    assert.equal(result.status, status, result.stderr || result.stdout);
    return result.stdout;
  }
  return { project, dest, run, manifest: join(dest, ".standards-sync.json") };
}

test("checks without writing, saves selection and restores missing files", t => {
  const { dest, run, manifest } = fixture(t);
  run(2);
  run(2, "--only", "../invalid");
  run(1, "--only", "third-party-encapsulation", "--check");
  assert.equal(existsSync(dest), false);
  run(0, "--only", "third-party-encapsulation");
  const state = JSON.parse(readFileSync(manifest));
  assert.match(state.revision, /^[a-f0-9]{40}$/);
  assert.deepEqual(Object.keys(state.files), ["third-party-encapsulation", "typescript-style"]);
  const file = join(dest, "typescript-style.md");
  const original = readFileSync(file, "utf8");
  assert.match(original, /^<!-- Generated/);
  run(0, "--check");
  assert.match(run(0), /in sync/);
  unlinkSync(file);
  run(1, "--check");
  assert.equal(existsSync(file), false);
  run(0);
  assert.equal(readFileSync(file, "utf8"), original);
});

test("preflights all files and preserves local overrides and edits", t => {
  const { dest, run, manifest } = fixture(t);
  mkdirSync(dest, { recursive: true });
  const local = join(dest, "project-overrides.md");
  const file = join(dest, "typescript-style.md");
  writeFileSync(local, "local");
  writeFileSync(file, "handwritten");
  run(2, "--all");
  assert.equal(existsSync(manifest), false);
  assert.equal(existsSync(join(dest, "doc-comments.md")), false);
  assert.equal(readFileSync(file, "utf8"), "handwritten");
  unlinkSync(file);
  run(0, "--all");
  writeFileSync(file, "edited");
  run(2, "--check");
  run(2);
  assert.equal(readFileSync(file, "utf8"), "edited");
  assert.equal(readFileSync(local, "utf8"), "local");
});

test("refreshes an unmodified older copy and refuses silent removal", t => {
  const { dest, run, manifest } = fixture(t);
  run(0, "--only", "go-style");
  const file = join(dest, "go-style.md");
  const original = readFileSync(file, "utf8");
  const state = JSON.parse(readFileSync(manifest));
  writeFileSync(file, "older");
  state.files["go-style"] = createHash("sha256").update("older").digest("hex");
  writeFileSync(manifest, JSON.stringify(state));
  run(1, "--check");
  assert.equal(readFileSync(file, "utf8"), "older");
  run(0);
  assert.equal(readFileSync(file, "utf8"), original);
  run(2, "--only", "doc-comments");
});

test("refuses linked directories and files", t => {
  const { project, dest, run } = fixture(t);
  const docs = join(project, "docs");
  symlinkSync(project, docs);
  run(2, "--all");
  unlinkSync(docs);
  mkdirSync(dest, { recursive: true });
  symlinkSync(script, join(dest, "go-style.md"));
  run(2, "--all");
});
