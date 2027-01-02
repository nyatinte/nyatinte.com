import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { favorites } from "../src/lib/favorites/favorites";

type SubsetFont = (
  originalFont: Buffer,
  text: string,
  options: { keepFeatures?: Array<string>; targetFormat: "woff2" },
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
  {
    output: "mplus1p-regular-subset.woff2",
    source: "mplus1p-regular.woff2",
    text: collectFontText,
  },
  {
    output: "mplus1p-bold-subset.woff2",
    source: "mplus1p-bold.woff2",
    text: collectFontText,
  },
  {
    keepFeatures: ["kern"],
    output: "yusei-magic-subset.woff2",
    source: "yusei-magic.woff2",
    text: () => favorites.map(({ title }) => title).join(""),
  },
];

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

export function fontSubsetHash() {
  const hash = createHash("sha256");
  for (const file of fontSubsetFiles) {
    hash.update(file.text());
    hash.update(readFileSync(join(fontDirectory, file.source)));
    hash.update(readFileSync(join(fontDirectory, file.output)));
  }
  return hash.digest("hex");
}

export async function buildFontSubset() {
  for (const file of fontSubsetFiles) {
    const source = readFileSync(join(fontDirectory, file.source));
    const subset = await subsetFont(source, file.text(), {
      keepFeatures: file.keepFeatures,
      targetFormat: "woff2",
    });
    writeFileSync(join(fontDirectory, file.output), subset);
  }
  const hash = fontSubsetHash();
  writeFileSync(join(fontDirectory, "subset.sha256"), `${hash}\n`);
  return hash;
}
