import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

const pathsFilterUsePattern = /^dorny\/paths-filter(?:@|$)/;

function hasNegation(value) {
  if (typeof value === "string") {
    return value.split(/\r?\n/).some((line) => {
      const trimmed = line.trim();
      if (trimmed === "" || trimmed.startsWith("#")) {
        return false;
      }
      const item = trimmed.startsWith("-") ? trimmed.slice(1).trim() : trimmed;
      return /^(['"]?)!/.test(item);
    });
  }
  if (Array.isArray(value)) {
    return value.some(hasNegation);
  }
  if (value && typeof value === "object") {
    return Object.values(value).some(hasNegation);
  }
  return false;
}

function findPathsFilterUsesLines(content) {
  const lines = [];
  const sourceLines = content.split(/\r?\n/);
  for (let index = 0; index < sourceLines.length; index += 1) {
    const match = /^\s*(?:-\s*)?uses\s*:\s*(.*)$/.exec(sourceLines[index]);
    if (!match) {
      continue;
    }
    let value = match[1].trim();
    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0];
      const end = value.indexOf(quote, 1);
      value = end === -1 ? value.slice(1) : value.slice(1, end);
    } else {
      value = value.split(/\s+#/)[0].trim();
    }
    if (pathsFilterUsePattern.test(value)) {
      lines.push(index + 1);
    }
  }
  return lines;
}

export function checkPathsFilterContent(content, filePath = "<input>") {
  const workflow = parse(content);
  const usesLines = findPathsFilterUsesLines(content);
  let usesIndex = 0;
  const violations = [];
  for (const job of Object.values(workflow?.jobs ?? {})) {
    if (!Array.isArray(job?.steps)) {
      continue;
    }
    for (const step of job.steps) {
      if (
        typeof step?.uses !== "string" ||
        !pathsFilterUsePattern.test(step.uses)
      ) {
        continue;
      }
      const line = usesLines[usesIndex] ?? 1;
      usesIndex += 1;
      const withValue = step.with;
      if (!withValue || typeof withValue !== "object") {
        continue;
      }
      if (withValue["predicate-quantifier"] === "every") {
        continue;
      }
      if (hasNegation(withValue.filters)) {
        violations.push({
          file: filePath,
          line,
          message:
            "dorny/paths-filter の否定パターンには predicate-quantifier: every が必要です",
        });
      }
    }
  }
  return violations;
}

export function checkPathsFilterInDir(rootDir = process.cwd()) {
  const workflowDir = join(rootDir, ".github/workflows");
  const entries = readdirSync(workflowDir, { withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile() && /\.(?:yml|yaml)$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  const violations = [];
  for (const name of names) {
    const absPath = join(workflowDir, name);
    const relPath = join(".github/workflows", name);
    violations.push(
      ...checkPathsFilterContent(readFileSync(absPath, "utf8"), relPath),
    );
  }
  return violations;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const violations = checkPathsFilterInDir(process.argv[2] ?? process.cwd());
    for (const violation of violations) {
      console.error(
        `${violation.file}:${violation.line}: ${violation.message}`,
      );
    }
    if (violations.length > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
