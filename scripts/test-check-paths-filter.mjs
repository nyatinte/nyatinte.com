import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkPathsFilterContent,
  checkPathsFilterInDir,
} from "./check-paths-filter.mjs";

function workflow(stepYaml) {
  return `name: CI
on: pull_request
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - name: Check out repository
        uses: actions/checkout@v7
${stepYaml}
`;
}

function step(filters, quantifierLine = "") {
  const withBlock = [
    quantifierLine,
    "          filters: |",
    ...filters.map((line) => `            ${line}`),
  ]
    .filter((line) => line !== "")
    .join("\n");
  return `      - name: Detect application changes
        uses: dorny/paths-filter@v4 # v4.0.3
        id: paths
        with:
${withBlock}`;
}

function createRoot(content) {
  const dir = mkdtempSync(join(tmpdir(), "check-paths-filter-"));
  mkdirSync(join(dir, ".github/workflows"), { recursive: true });
  writeFileSync(join(dir, ".github/workflows/ci.yml"), content);
  return dir;
}

function runCli(rootDir) {
  return spawnSync(process.execPath, [
    "scripts/check-paths-filter.mjs",
    rootDir,
  ]);
}

test("否定パターンと predicate-quantifier 無しは違反になる", () => {
  const violations = checkPathsFilterContent(
    workflow(step(["app:", "  - '**'", "  - '!README.md'"])),
  );
  assert.equal(violations.length, 1);
  assert.equal(violations[0].line, 10);
  assert.match(violations[0].message, /predicate-quantifier: every/);
});

test("否定パターンと predicate-quantifier: some は違反になる", () => {
  const violations = checkPathsFilterContent(
    workflow(
      step(
        ["app:", "  - '**'", "  - '!README.md'"],
        "          predicate-quantifier: some",
      ),
    ),
  );
  assert.equal(violations.length, 1);
});

test("否定パターンと predicate-quantifier: every は通る", () => {
  for (const value of ["every", "'every'", '"every"']) {
    const violations = checkPathsFilterContent(
      workflow(
        step(
          ["app:", "  - '**'", "  - '!README.md'"],
          `          predicate-quantifier: ${value}`,
        ),
      ),
    );
    assert.deepEqual(violations, []);
  }
});

test("否定パターンが無ければ predicate-quantifier 無しでも通る", () => {
  const violations = checkPathsFilterContent(
    workflow(step(["app:", "  - '**'"])),
  );
  assert.deepEqual(violations, []);
});

test("with が uses より前にあっても違反を検出する", () => {
  const content = `name: CI
on: pull_request
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - name: Detect application changes
        with:
          filters: |
            app:
              - '**'
              - '!README.md'
        uses: dorny/paths-filter@v4
`;
  const violations = checkPathsFilterContent(content);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].line, 13);
  assert.match(violations[0].message, /predicate-quantifier: every/);
});

test("- uses の同一行形式でも違反を検出する", () => {
  const content = `name: CI
on: pull_request
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: dorny/paths-filter@v4
        with:
          filters: |
            app:
              - '**'
              - '!docs/**'
`;
  const violations = checkPathsFilterContent(content);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].line, 7);
});

test("複数の paths-filter で不正なステップだけを検出する", () => {
  const content = workflow(`      - name: Valid
        uses: dorny/paths-filter@v4
        with:
          predicate-quantifier: every
          filters: |
            app:
              - '**'
              - '!README.md'
      - name: Invalid
        uses: dorny/paths-filter@v4
        with:
          filters: |
            app:
              - '**'
              - '!AGENTS.md'
`);
  const violations = checkPathsFilterContent(content);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].line, 18);
});

test("CLI は有効なワークフローで 0、不正なワークフローで非 0 を返す", () => {
  const validDir = createRoot(
    workflow(
      step(
        ["app:", "  - '**'", "  - '!README.md'"],
        "          predicate-quantifier: every",
      ),
    ),
  );
  const invalidDir = createRoot(
    workflow(step(["app:", "  - '**'", "  - '!README.md'"])),
  );
  try {
    assert.deepEqual(checkPathsFilterInDir(validDir), []);
    assert.equal(runCli(validDir).status, 0);
    assert.equal(checkPathsFilterInDir(invalidDir).length, 1);
    const result = runCli(invalidDir);
    assert.notEqual(result.status, 0);
    assert.match(String(result.stderr), /ci\.yml/);
  } finally {
    rmSync(validDir, { force: true, recursive: true });
    rmSync(invalidDir, { force: true, recursive: true });
  }
});
