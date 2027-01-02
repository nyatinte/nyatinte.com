import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vite-plus/test";

function walk(directory: string): Array<string> {
  const results: Array<string> = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "target" || entry.name === "node_modules") {
      continue;
    }
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(fullPath));
      continue;
    }
    results.push(fullPath);
  }
  return results;
}

const sourceFiles = walk("src").filter((file) =>
  /\.(?:ts|astro|css)$/u.test(file),
);
const checkedSourceFiles = sourceFiles.filter(
  (file) => relative(".", file) !== "src/tests/code-quality.test.ts",
);
const lintIgnorePattern =
  /(?:oxlint-disable|eslint-disable|stylelint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck)/u;
const explicitAnyPattern = /(?:[:<]\s*any\b|\bas\s+any\b)/u;
const classDeclarationPattern = /^\s*(?:export\s+)?class\s+[A-Z]/mu;

test("Svelte ファイルが残っていない", () => {
  const svelteFiles = walk("src").filter((file) =>
    /\.svelte(?:\.ts|\.js)?$/u.test(file),
  );
  expect(svelteFiles, "Svelte ファイルが残っている").toEqual([]);
});

test("src 配下に lint ignore ディレクティブと ts-ignore を残さない", () => {
  const violations: Array<string> = [];
  for (const file of checkedSourceFiles) {
    const content = readFileSync(file, "utf8");
    if (lintIgnorePattern.test(content)) {
      violations.push(relative(".", file));
    }
  }
  expect(violations, "lint ignore ディレクティブが残っている").toEqual([]);
});

test("src 配下の TypeScript と Astro に明示的な any を残さない", () => {
  const violations: Array<string> = [];
  for (const file of checkedSourceFiles) {
    if (file.endsWith(".css")) {
      continue;
    }
    const content = readFileSync(file, "utf8");
    if (explicitAnyPattern.test(content)) {
      violations.push(relative(".", file));
    }
  }
  expect(violations, "明示的な any が残っている").toEqual([]);
});

test("src 配下の TypeScript で class 宣言を使わない", () => {
  const violations: Array<string> = [];
  for (const file of checkedSourceFiles) {
    if (!file.endsWith(".ts")) {
      continue;
    }
    const content = readFileSync(file, "utf8");
    if (classDeclarationPattern.test(content)) {
      violations.push(relative(".", file));
    }
  }
  expect(violations, "class 宣言が使われている").toEqual([]);
});
