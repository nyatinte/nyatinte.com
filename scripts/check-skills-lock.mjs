import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const LOCAL_SKILLS = new Set(["pr"]);

const v2ExcludedFiles = new Set(["metadata.json"]);
const v2ExcludedDirectories = new Set([
  ".git",
  "__pycache__",
  "__pypackages__",
]);
const v1ExcludedDirectories = new Set([".git", "node_modules"]);

function collectFiles(root, excludedFiles, excludedDirectories) {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const absPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!excludedDirectories.has(entry.name)) {
          walk(absPath);
        }
      } else if (entry.isFile() && !excludedFiles.has(entry.name)) {
        files.push({
          absPath,
          relativePath: relative(root, absPath).split(sep).join("/"),
        });
      }
    }
  }
  walk(root);
  return files;
}

function computeV1Hash(skillDir) {
  const files = collectFiles(skillDir, new Set(), v1ExcludedDirectories).sort(
    (a, b) => a.relativePath.localeCompare(b.relativePath),
  );
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file.relativePath);
    hash.update(readFileSync(file.absPath));
  }
  return hash.digest("hex");
}

function computeV2Hash(skillDir) {
  const files = collectFiles(skillDir, v2ExcludedFiles, v2ExcludedDirectories)
    .map((file) => {
      let content = readFileSync(file.absPath);
      if (!content.includes(0)) {
        content = Buffer.from(
          content.toString("utf8").replaceAll("\r\n", "\n"),
        );
      }
      return { pathBuf: Buffer.from(file.relativePath, "utf8"), content };
    })
    .sort((a, b) => Buffer.compare(a.pathBuf, b.pathBuf));
  const hash = createHash("sha256");
  for (const { pathBuf, content } of files) {
    hash.update(pathBuf);
    hash.update("\0");
    hash.update(String(content.length));
    hash.update("\0");
    hash.update(content);
  }
  return hash.digest("hex");
}

export function checkSkillsLock(
  rootDir = process.cwd(),
  localSkills = LOCAL_SKILLS,
) {
  let lock;
  try {
    lock = JSON.parse(readFileSync(join(rootDir, "skills-lock.json"), "utf8"));
  } catch (error) {
    return [`skills-lock.json を読み込めません: ${error.message}`];
  }
  if (
    !lock ||
    typeof lock !== "object" ||
    !lock.skills ||
    typeof lock.skills !== "object" ||
    Array.isArray(lock.skills)
  ) {
    return ["skills-lock.json の形式が不正です"];
  }

  let entries;
  try {
    entries = readdirSync(join(rootDir, ".agents/skills"), {
      withFileTypes: true,
    });
  } catch (error) {
    return [`.agents/skills を読み込めません: ${error.message}`];
  }
  const directories = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const directorySet = new Set(directories);
  const lockNames = Object.keys(lock.skills).sort();

  const errors = [];
  for (const name of lockNames) {
    const entry = lock.skills[name];
    if (!directorySet.has(name)) {
      errors.push(
        `skills-lock.json にあるスキルが .agents/skills にありません: ${name}`,
      );
    }
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.computedHash !== "string" ||
      entry.computedHash.trim() === ""
    ) {
      errors.push(`${name} の computedHash が skills-lock.json にありません`);
      continue;
    }
    if (!directorySet.has(name)) {
      continue;
    }
    const skillDir = join(rootDir, ".agents/skills", name);
    const v2Hash = computeV2Hash(skillDir);
    if (lock.version === 2) {
      if (entry.computedHash !== v2Hash) {
        errors.push(
          `${name} の computedHash が .agents/skills/${name} と一致しません`,
        );
      }
    } else if (
      entry.computedHash !== computeV1Hash(skillDir) &&
      entry.computedHash !== v2Hash
    ) {
      errors.push(
        `${name} の computedHash が .agents/skills/${name} と一致しません`,
      );
    }
  }
  for (const name of directories) {
    if (!Object.hasOwn(lock.skills, name) && !localSkills.has(name)) {
      errors.push(`.agents/skills/${name} が skills-lock.json にありません`);
    }
  }
  return errors;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const errors = checkSkillsLock(process.argv[2] ?? process.cwd());
    for (const message of errors) {
      console.error(message);
    }
    if (errors.length > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
