import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkLeftoversInDir,
  checkPackageJsonLeftovers,
  checkPlaceholderContent,
  checkWorkflowLeftovers,
} from "./check-leftovers.mjs";

function createRoot(files) {
  const dir = mkdtempSync(join(tmpdir(), "check-leftovers-"));
  for (const [relPath, content] of Object.entries(files)) {
    const absPath = join(dir, relPath);
    mkdirSync(join(absPath, ".."), { recursive: true });
    writeFileSync(absPath, content);
  }
  return dir;
}

function runCli(rootDir) {
  return spawnSync(process.execPath, ["scripts/check-leftovers.mjs", rootDir]);
}

test("src/content の編集用プレースホルダーを検出し、通常の記事は通す", () => {
  const bad = checkPlaceholderContent(
    "---\ntitle: 記事\n---\n\n【ここに本文を書く】\n",
    "src/content/log/sample/index.md",
  );
  assert.equal(bad.length, 1);
  assert.equal(bad[0].file, "src/content/log/sample/index.md");
  assert.equal(bad[0].line, 5);
  assert.match(bad[0].message, /プレースホルダー/);

  const good = checkPlaceholderContent(
    "---\ntitle: 記事\n---\n\n通常の本文です。\n",
    "src/content/log/sample/index.md",
  );
  assert.deepEqual(good, []);
});

test("ワークフローの env に残ったデバッグ用環境変数を検出し、通常の環境変数は通す", () => {
  const bad = checkWorkflowLeftovers(
    `name: CI
on: pull_request
env:
  RUST_LOG: debug
jobs:
  verify:
    runs-on: ubuntu-latest
    env:
      ACTIONS_STEP_DEBUG: "true"
    steps:
      - name: Build
        env:
          WRANGLER_DEBUG: "1"
          DEBUG: "*"
        run: pnpm build
`,
    ".github/workflows/ci.yml",
  );
  assert.equal(bad.length, 4);
  assert.deepEqual(
    bad.map((v) => v.line),
    [4, 9, 13, 14],
  );
  assert.match(bad[0].message, /RUST_LOG/);
  assert.match(bad[1].message, /ACTIONS_STEP_DEBUG/);
  assert.match(bad[2].message, /WRANGLER_DEBUG/);
  assert.match(bad[3].message, /DEBUG/);

  const good = checkWorkflowLeftovers(
    `name: CI
on: pull_request
env:
  APP_ENV: test
  CF_SEND_TELEMETRY: "false"
  VP_GIT_HOOKS: "0"
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - name: Build
        run: pnpm build
`,
    ".github/workflows/ci.yml",
  );
  assert.deepEqual(good, []);
});

test("ワークフローの run 内のデバッグ用環境変数代入を検出し、コメント行は無視する", () => {
  const violations = checkWorkflowLeftovers(
    `name: CI
on: pull_request
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - name: Build
        run: |
          # RUST_LOG=debug pnpm build
          RUST_LOG=debug pnpm build
          export VITE_DEBUG=1
      - name: Test
        run: DEBUG=1 pnpm test
`,
    ".github/workflows/ci.yml",
  );
  assert.equal(violations.length, 3);
  assert.deepEqual(
    violations.map((v) => v.line),
    [10, 11, 13],
  );
  assert.match(violations[0].message, /RUST_LOG/);
  assert.match(violations[1].message, /VITE_DEBUG/);
  assert.match(violations[2].message, /DEBUG/);
});

test("package.json の scripts 内のデバッグ用環境変数を検出し、通常の環境変数は通す", () => {
  const bad = checkPackageJsonLeftovers(
    JSON.stringify(
      {
        scripts: {
          build: "RUST_LOG=debug vp build",
          test: "VITE_DEBUG=1 vp test",
          ci: "sh -c 'DEBUG=1 pnpm test'",
        },
      },
      null,
      2,
    ),
  );
  assert.equal(bad.length, 3);
  assert.deepEqual(
    bad.map((v) => v.line),
    [3, 4, 5],
  );
  assert.match(bad[0].message, /RUST_LOG/);
  assert.match(bad[1].message, /VITE_DEBUG/);
  assert.match(bad[2].message, /DEBUG/);

  const good = checkPackageJsonLeftovers(
    JSON.stringify(
      {
        scripts: {
          "build:preview": "NODE_ENV=development pnpm build",
          "check:ci": "APP_ENV=test sh -c 'pnpm check && pnpm build'",
        },
      },
      null,
      2,
    ),
  );
  assert.deepEqual(good, []);
});

test("CLI は違反なしで 0、違反ありで非 0 とファイルパスを返す", () => {
  const cleanDir = createRoot({
    "src/content/log/sample/index.md": "---\ntitle: OK\n---\n本文\n",
    ".github/workflows/ci.yml":
      "name: CI\njobs:\n  verify:\n    steps:\n      - run: pnpm build\n",
    "package.json": JSON.stringify({
      scripts: { build: "vp build" },
    }),
  });
  const dirtyDir = createRoot({
    "src/content/log/sample/index.md": "---\ntitle: NG\n---\n【未記入】\n",
    ".github/workflows/ci.yml":
      "name: CI\njobs:\n  verify:\n    steps:\n      - run: RUST_LOG=debug pnpm build\n",
    "package.json": JSON.stringify({
      scripts: { dev: "DEBUG=1 vp dev" },
    }),
  });
  try {
    assert.deepEqual(checkLeftoversInDir(cleanDir), []);
    assert.equal(runCli(cleanDir).status, 0);
    assert.equal(checkLeftoversInDir(dirtyDir).length, 3);
    const result = runCli(dirtyDir);
    assert.notEqual(result.status, 0);
    const stderr = String(result.stderr);
    assert.match(stderr, /src\/content\/log\/sample\/index\.md:4:/);
    assert.match(stderr, /\.github\/workflows\/ci\.yml:5:/);
    assert.match(stderr, /package\.json:1:/);
  } finally {
    rmSync(cleanDir, { force: true, recursive: true });
    rmSync(dirtyDir, { force: true, recursive: true });
  }
});
