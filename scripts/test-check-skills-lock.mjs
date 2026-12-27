import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkSkillsLock } from "./check-skills-lock.mjs";

function createRoot(lock, skillNames) {
  const dir = mkdtempSync(join(tmpdir(), "check-skills-lock-"));
  if (lock !== undefined) {
    writeFileSync(
      join(dir, "skills-lock.json"),
      typeof lock === "string" ? lock : JSON.stringify(lock),
    );
  }
  for (const name of skillNames) {
    mkdirSync(join(dir, ".agents/skills", name), { recursive: true });
  }
  return dir;
}

function runCli(rootDir) {
  return spawnSync(process.execPath, [
    "scripts/check-skills-lock.mjs",
    rootDir,
  ]);
}

test("lock と .agents/skills が一致し pr だけが allowlist なら 0 件", () => {
  const dir = createRoot({ skills: { alpha: {}, beta: {} } }, [
    "alpha",
    "beta",
    "pr",
  ]);
  try {
    assert.deepEqual(checkSkillsLock(dir), []);
    const result = runCli(dir);
    assert.equal(result.status, 0);
    assert.equal(String(result.stderr), "");
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("lock にあるスキルが .agents/skills に無いとエラー", () => {
  const dir = createRoot({ skills: { alpha: {}, beta: {} } }, ["alpha"]);
  try {
    const errors = checkSkillsLock(dir);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /beta/);
    const result = runCli(dir);
    assert.notEqual(result.status, 0);
    assert.match(String(result.stderr), /beta/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("lock にも allowlist にも無いディレクトリはエラー", () => {
  const dir = createRoot({ skills: { alpha: {} } }, ["alpha", "extra"]);
  try {
    const errors = checkSkillsLock(dir);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /extra/);
    const result = runCli(dir);
    assert.notEqual(result.status, 0);
    assert.match(String(result.stderr), /extra/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("skills-lock.json が無い・不正な JSON だとエラー", () => {
  for (const lock of [undefined, "{not json"]) {
    const dir = createRoot(lock, []);
    try {
      assert.equal(checkSkillsLock(dir).length, 1);
      assert.notEqual(runCli(dir).status, 0);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  }
});
