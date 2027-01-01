import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";

type SubsetFont = (
  originalFont: Buffer,
  text: string,
  options: { targetFormat: "woff2" },
) => Promise<Buffer>;

const require = createRequire(import.meta.url);
const subsetFont = require("subset-font") as SubsetFont;

const fontDirectory = "src/lib/assets/fonts";
const sourceDirectory = "src";
const sourceExtensions = new Set([".css", ".html", ".md", ".svelte", ".ts"]);
const testFilePattern = /\.test\.ts$/u;
const slidePattern = /^src\/content\/slides\//u;
const frontmatterPattern = /^---\n[\s\S]*?\n---$/mu;
const commentPattern = /^[ \t]*(?:\/\/.*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->)/gmu;

const fontSubsetFiles = [
  { output: "mplus1p-regular-subset.woff2", source: "mplus1p-regular.woff2" },
  { output: "mplus1p-bold-subset.woff2", source: "mplus1p-bold.woff2" },
] as const;

export function displayedText(path: string, source: string) {
  if (slidePattern.test(path)) {
    return frontmatterPattern.exec(source)?.[0] ?? "";
  }
  return path.endsWith(".md") ? source : source.replaceAll(commentPattern, "");
}

function collectFontText() {
  const characters = new Set<string>();
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (
        !sourceExtensions.has(extname(entry.name)) ||
        testFilePattern.test(entry.name)
      ) {
        continue;
      }
      // ラテン文字は latin 用フォントが持つため、日本語フォントは U+0100 以上だけを残す。
      for (const character of displayedText(path, readFileSync(path, "utf8"))) {
        if ((character.codePointAt(0) ?? 0) > 0xff) {
          characters.add(character);
        }
      }
    }
  };
  walk(sourceDirectory);
  return [...characters].sort().join("");
}

export function fontSubsetHash(text = collectFontText()) {
  const hash = createHash("sha256");
  hash.update(text);
  for (const file of fontSubsetFiles) {
    hash.update(readFileSync(join(fontDirectory, file.source)));
    hash.update(readFileSync(join(fontDirectory, file.output)));
  }
  return hash.digest("hex");
}

export async function buildFontSubset() {
  const text = collectFontText();
  for (const file of fontSubsetFiles) {
    const source = readFileSync(join(fontDirectory, file.source));
    const subset = await subsetFont(source, text, { targetFormat: "woff2" });
    writeFileSync(join(fontDirectory, file.output), subset);
  }
  const hash = fontSubsetHash(text);
  writeFileSync(join(fontDirectory, "subset.sha256"), `${hash}\n`);
  return hash;
}
