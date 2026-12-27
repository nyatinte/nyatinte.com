import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkSkillsLock } from "./check-skills-lock.mjs";

const EMPTY_HASH =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const V1_HASH =
  "3bc5fb1831ffa8f8861d5cd6c7a3f918c367b7dee937d0190f6d81ebd9c3462b";
const V2_HASH =
  "0cfe932b8e9ea683ef5193d737998312b2d1a16e84256d54b9470789a364bf11";

function writeSkillFiles(skillDir) {
  mkdirSync(join(skillDir, "notes"), { recursive: true });
  mkdirSync(join(skillDir, "assets"), { recursive: true });
  writeFileSync(join(skillDir, "SKILL.md"), "# alpha\n");
  writeFileSync(join(skillDir, "notes/crlf.txt"), "line1\r\nline2\r\n");
  writeFileSync(
    join(skillDir, "assets/blob.bin"),
    Buffer.from([0, 1, 2, 13, 10, 255]),
  );
}

function createRoot(lock, skillNames, filesBySkill = {}) {
  const dir = mkdtempSync(join(tmpdir(), "check-skills-lock-"));
  if (lock !== undefined) {
    writeFileSync(
      join(dir, "skills-lock.json"),
      typeof lock === "string" ? lock : JSON.stringify(lock),
    );
  }
  for (const name of skillNames) {
    const skillDir = join(dir, ".agents/skills", name);
    mkdirSync(skillDir, { recursive: true });
    if (filesBySkill[name]) {
      filesBySkill[name](skillDir);
    }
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
  const dir = createRoot(
    {
      version: 1,
      skills: {
        alpha: { computedHash: V1_HASH },
        beta: { computedHash: EMPTY_HASH },
      },
    },
    ["alpha", "beta", "pr"],
    { alpha: writeSkillFiles },
  );
  try {
    assert.deepEqual(checkSkillsLock(dir), []);
    const result = runCli(dir);
    assert.equal(result.status, 0);
    assert.equal(String(result.stderr), "");
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("version 1 は v1 ハッシュ一致のみを受け入れる", () => {
  const valid = createRoot(
    { version: 1, skills: { alpha: { computedHash: V1_HASH } } },
    ["alpha"],
    { alpha: writeSkillFiles },
  );
  const v2 = createRoot(
    { version: 1, skills: { alpha: { computedHash: V2_HASH } } },
    ["alpha"],
    { alpha: writeSkillFiles },
  );
  try {
    assert.deepEqual(checkSkillsLock(valid), []);
    const errors = checkSkillsLock(v2);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /alpha/);
    assert.notEqual(runCli(v2).status, 0);
  } finally {
    rmSync(valid, { force: true, recursive: true });
    rmSync(v2, { force: true, recursive: true });
  }
});

test("version が欠落・未知だとエラー", () => {
  for (const version of [undefined, 3]) {
    const lock = { skills: { alpha: { computedHash: V1_HASH } } };
    if (version !== undefined) {
      lock.version = version;
    }
    const dir = createRoot(lock, ["alpha"], { alpha: writeSkillFiles });
    try {
      const errors = checkSkillsLock(dir);
      assert.equal(errors.length, 1);
      assert.match(errors[0], /version/);
      assert.notEqual(runCli(dir).status, 0);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  }
});

test("version 2 は v2 ハッシュ一致のみを受け入れる", () => {
  const valid = createRoot(
    { version: 2, skills: { alpha: { computedHash: V2_HASH } } },
    ["alpha"],
    { alpha: writeSkillFiles },
  );
  const legacy = createRoot(
    { version: 2, skills: { alpha: { computedHash: V1_HASH } } },
    ["alpha"],
    { alpha: writeSkillFiles },
  );
  try {
    assert.deepEqual(checkSkillsLock(valid), []);
    const errors = checkSkillsLock(legacy);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /alpha/);
    assert.notEqual(runCli(legacy).status, 0);
  } finally {
    rmSync(valid, { force: true, recursive: true });
    rmSync(legacy, { force: true, recursive: true });
  }
});

test("ファイルが改変されたスキルはハッシュ不一致でエラー", () => {
  const dir = createRoot(
    { version: 1, skills: { alpha: { computedHash: V1_HASH } } },
    ["alpha"],
    {
      alpha: (skillDir) => {
        writeSkillFiles(skillDir);
        writeFileSync(join(skillDir, "extra.txt"), "extra\n");
      },
    },
  );
  try {
    const errors = checkSkillsLock(dir);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /alpha/);
    const result = runCli(dir);
    assert.notEqual(result.status, 0);
    assert.match(String(result.stderr), /alpha/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("computedHash が欠落・空だとエラー", () => {
  for (const entry of [{}, { computedHash: "" }, { computedHash: "   " }]) {
    const dir = createRoot(
      { version: 1, skills: { alpha: entry } },
      ["alpha"],
      { alpha: writeSkillFiles },
    );
    try {
      const errors = checkSkillsLock(dir);
      assert.equal(errors.length, 1);
      assert.match(errors[0], /alpha/);
      assert.match(errors[0], /computedHash/);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  }
});

test("lock にあるスキルが .agents/skills に無いとエラー", () => {
  const dir = createRoot(
    {
      version: 1,
      skills: {
        alpha: { computedHash: EMPTY_HASH },
        beta: { computedHash: EMPTY_HASH },
      },
    },
    ["alpha"],
  );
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
  const dir = createRoot(
    { version: 1, skills: { alpha: { computedHash: EMPTY_HASH } } },
    ["alpha", "extra"],
  );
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
