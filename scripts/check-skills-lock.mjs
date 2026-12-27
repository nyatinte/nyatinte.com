import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const LOCAL_SKILLS = new Set(["pr"]);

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
    if (!directorySet.has(name)) {
      errors.push(
        `skills-lock.json にあるスキルが .agents/skills にありません: ${name}`,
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
