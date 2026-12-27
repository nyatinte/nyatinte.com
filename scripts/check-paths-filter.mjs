import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const pathsFilterUsePattern = /^dorny\/paths-filter(?:@|$)/;
const negationPattern = /^\s*-\s+(?:['"]!|!)/;
const blockScalarHeaderPattern = /^[|>][0-9+-]*(?:\s+#.*)?$/;
const mappingPattern = /^([A-Za-z0-9_-]+):(?:\s*(.*))?$/;

function stripComment(value) {
  let quote;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (quote) {
      if (char === quote) {
        quote = undefined;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      continue;
    }
    if (char === "#" && (index === 0 || /\s/.test(value.at(index - 1)))) {
      return value.slice(0, index);
    }
  }
  return value;
}

function stripQuotes(value) {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    (trimmed.at(0) === "'" || trimmed.at(0) === '"') &&
    trimmed.at(-1) === trimmed.at(0)
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseEntries(content) {
  const lines = content.split(/\r?\n/);
  const entries = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines.at(index);
    const rawIndent = line.length - line.trimStart().length;
    let rest = line.slice(rawIndent);
    if (rest === "" || rest.startsWith("#")) {
      index += 1;
      continue;
    }
    const hasDash = /^-\s/.test(rest);
    if (hasDash) {
      rest = rest.replace(/^-\s+/, "");
    }
    const keyIndent = rawIndent + (hasDash ? 2 : 0);
    const match = mappingPattern.exec(rest);
    if (!match) {
      index += 1;
      continue;
    }
    const key = match.at(1);
    const rawValue = match.at(2) ?? "";
    const entry = {
      blockLines: [],
      hasDash,
      key,
      keyIndent,
      line: index + 1,
      rawIndent,
      value: "",
    };
    if (blockScalarHeaderPattern.test(rawValue.trim())) {
      let next = index + 1;
      while (next < lines.length) {
        const nextLine = lines.at(next);
        if (nextLine.trim() === "") {
          entry.blockLines.push("");
          next += 1;
          continue;
        }
        const nextIndent = nextLine.length - nextLine.trimStart().length;
        if (nextIndent <= keyIndent) {
          break;
        }
        entry.blockLines.push(nextLine);
        next += 1;
      }
      index = next;
    } else {
      entry.value = stripComment(rawValue).trim();
      index += 1;
    }
    entries.push(entry);
  }
  return entries;
}

export function checkPathsFilterContent(content, filePath = "<input>") {
  const entries = parseEntries(content);
  const violations = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries.at(index);
    if (entry.key !== "uses") {
      continue;
    }
    const uses = stripQuotes(entry.value);
    if (!pathsFilterUsePattern.test(uses)) {
      continue;
    }
    const stepEntries = [];
    for (let next = index + 1; next < entries.length; next += 1) {
      const candidate = entries.at(next);
      if (
        candidate.keyIndent < entry.keyIndent ||
        (candidate.hasDash && candidate.rawIndent < entry.keyIndent)
      ) {
        break;
      }
      stepEntries.push(candidate);
    }
    const withIndex = stepEntries.findIndex((item) => item.key === "with");
    if (withIndex === -1) {
      continue;
    }
    const withEntry = stepEntries[withIndex];
    const withEntries = [];
    for (let next = withIndex + 1; next < stepEntries.length; next += 1) {
      const candidate = stepEntries.at(next);
      if (candidate.keyIndent <= withEntry.keyIndent) {
        break;
      }
      withEntries.push(candidate);
    }
    const quantifierEntry = withEntries.find(
      (item) => item.key === "predicate-quantifier",
    );
    const quantifier = quantifierEntry
      ? stripQuotes(quantifierEntry.value)
      : undefined;
    const filtersEntry = withEntries.find((item) => item.key === "filters");
    if (!filtersEntry) {
      continue;
    }
    const filtersLines =
      filtersEntry.blockLines.length > 0
        ? filtersEntry.blockLines
        : [filtersEntry.value];
    const hasNegation = filtersLines.some((line) => {
      const trimmed = line.trim();
      return (
        trimmed !== "" && !trimmed.startsWith("#") && negationPattern.test(line)
      );
    });
    if (hasNegation && quantifier !== "every") {
      violations.push({
        file: filePath,
        line: entry.line,
        message:
          "dorny/paths-filter の否定パターンには predicate-quantifier: every が必要です",
      });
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
