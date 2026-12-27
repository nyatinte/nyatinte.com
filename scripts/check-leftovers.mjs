import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { LineCounter, isMap, isScalar, isSeq, parseDocument } from "yaml";

const placeholderPattern = /【/;
const debugEnvNamePattern =
  /^(?:RUST_LOG|DEBUG|[A-Z0-9_]+_DEBUG|DEBUG_[A-Z0-9_]+)$/;
const debugEnvAssignPattern =
  /(?:^|[\s;|&('"])(?:export\s+)?(RUST_LOG|DEBUG|[A-Z0-9_]+_DEBUG|DEBUG_[A-Z0-9_]+)=/g;

function lineOf(node, lineCounter) {
  return node?.range ? lineCounter.linePos(node.range[0]).line : 1;
}

function collectMarkdownFiles(dir, rootDir, result = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const absPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectMarkdownFiles(absPath, rootDir, result);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      result.push({
        absPath,
        relPath: relative(rootDir, absPath).split(sep).join("/"),
      });
    }
  }
  return result;
}

function checkEnvMap(envNode, filePath, lineCounter, violations) {
  if (!isMap(envNode)) {
    return;
  }
  for (const pair of envNode.items) {
    if (!isScalar(pair.key) || pair.key.value === null) {
      continue;
    }
    const name = String(pair.key.value);
    if (debugEnvNamePattern.test(name)) {
      violations.push({
        file: filePath,
        line: lineOf(pair.key, lineCounter),
        message: `デバッグ用環境変数 ${name} が残っています`,
      });
    }
  }
}

function checkRunScalar(runNode, filePath, lineCounter, violations) {
  if (!isScalar(runNode) || typeof runNode.value !== "string") {
    return;
  }
  const baseLine = lineOf(runNode, lineCounter);
  const isBlockScalar =
    runNode.type === "BLOCK_LITERAL" || runNode.type === "BLOCK_FOLDED";
  const lines = runNode.value.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim().startsWith("#")) {
      continue;
    }
    for (const match of line.matchAll(debugEnvAssignPattern)) {
      violations.push({
        file: filePath,
        line: baseLine + (isBlockScalar ? 1 : 0) + index,
        message: `デバッグ用環境変数 ${match[1]} が残っています`,
      });
    }
  }
}

export function checkPlaceholderContent(content, filePath = "<input>") {
  const violations = [];
  const lines = content.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (placeholderPattern.test(lines[index])) {
      violations.push({
        file: filePath,
        line: index + 1,
        message: "編集用プレースホルダーが残っています",
      });
    }
  }
  return violations;
}

export function checkWorkflowLeftovers(content, filePath = "<input>") {
  const lineCounter = new LineCounter();
  const doc = parseDocument(content, { lineCounter });
  const violations = [];
  if (!isMap(doc.contents)) {
    return violations;
  }
  checkEnvMap(doc.get("env", true), filePath, lineCounter, violations);
  const jobs = doc.get("jobs", true);
  if (!isMap(jobs)) {
    return violations;
  }
  for (const jobPair of jobs.items) {
    const job = jobPair.value;
    if (!isMap(job)) {
      continue;
    }
    checkEnvMap(job.get("env", true), filePath, lineCounter, violations);
    const steps = job.get("steps", true);
    if (!isSeq(steps)) {
      continue;
    }
    for (const step of steps.items) {
      if (!isMap(step)) {
        continue;
      }
      checkEnvMap(step.get("env", true), filePath, lineCounter, violations);
      checkRunScalar(step.get("run", true), filePath, lineCounter, violations);
    }
  }
  return violations;
}

export function checkPackageJsonLeftovers(content, filePath = "package.json") {
  const pkg = JSON.parse(content);
  const scripts = pkg?.scripts;
  if (!scripts || typeof scripts !== "object") {
    return [];
  }
  const lines = content.split(/\r?\n/);
  const violations = [];
  for (const [scriptName, command] of Object.entries(scripts)) {
    if (typeof command !== "string") {
      continue;
    }
    const keyToken = `${JSON.stringify(scriptName)}:`;
    const lineIndex = lines.findIndex((line) => line.includes(keyToken));
    const line = lineIndex === -1 ? 1 : lineIndex + 1;
    for (const match of command.matchAll(debugEnvAssignPattern)) {
      violations.push({
        file: filePath,
        line,
        message: `scripts.${scriptName} にデバッグ用環境変数 ${match[1]} が残っています`,
      });
    }
  }
  return violations;
}

export function checkLeftoversInDir(rootDir = process.cwd()) {
  const violations = [];
  const contentDir = join(rootDir, "src/content");
  if (existsSync(contentDir)) {
    const files = collectMarkdownFiles(contentDir, rootDir).sort((a, b) =>
      a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0,
    );
    for (const { absPath, relPath } of files) {
      violations.push(
        ...checkPlaceholderContent(readFileSync(absPath, "utf8"), relPath),
      );
    }
  }
  const workflowDir = join(rootDir, ".github/workflows");
  if (existsSync(workflowDir)) {
    const names = readdirSync(workflowDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(?:yml|yaml)$/.test(entry.name))
      .map((entry) => entry.name)
      .sort();
    for (const name of names) {
      const absPath = join(workflowDir, name);
      const relPath = join(".github/workflows", name);
      violations.push(
        ...checkWorkflowLeftovers(readFileSync(absPath, "utf8"), relPath),
      );
    }
  }
  const packageJsonPath = join(rootDir, "package.json");
  if (existsSync(packageJsonPath)) {
    violations.push(
      ...checkPackageJsonLeftovers(
        readFileSync(packageJsonPath, "utf8"),
        "package.json",
      ),
    );
  }
  return violations;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const violations = checkLeftoversInDir(process.argv[2] ?? process.cwd());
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
