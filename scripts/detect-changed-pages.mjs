import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { cruise } from "dependency-cruiser";
import { ARTICLE_DIRECTIVES } from "../src/lib/log/article-directives.ts";

const root = resolve(import.meta.dirname, "..");
const majorPages = ["/", "/favorites", "/log", "/pogo", "/slides"];
const layoutChildren = {
  log: "log/[slug]",
  slides: "slides/[id]",
};
const excludedPath = String.raw`(node_modules|\.test\.)`;
const regexSpecialCharacters = /[.*+?^${}()|[\]\\]/gu;
const directiveComponents = new Set(
  Object.values(ARTICLE_DIRECTIVES).map(({ fromLib }) => `src/lib/${fromLib}`),
);

export async function detectChangedPages(changedFiles) {
  const paths = new Set();
  const logSlugs = new Set();
  const slideIds = new Set();

  for (const file of changedFiles) {
    const logMatch = /^src\/content\/log\/([^/]+)\//u.exec(file);
    if (logMatch) {
      logSlugs.add(logMatch[1]);
      paths.add("/log");
      paths.add(`/log/${logMatch[1]}`);
    }
    const slideMatch = /^src\/content\/slides\/([^/]+)\//u.exec(file);
    if (slideMatch) {
      slideIds.add(slideMatch[1]);
      paths.add("/slides");
      paths.add(`/slides/${slideMatch[1]}`);
    }
  }

  for (const file of await reverseReachable(changedFiles)) {
    if (directiveComponents.has(file)) {
      paths.add("/log");
    }
    for (const page of routePages(file, logSlugs, slideIds)) {
      paths.add(page);
    }
  }
  return [...paths].sort((left, right) => left.localeCompare(right));
}

export function formatPreviewPagesSection(paths, previewUrl) {
  if (paths.length === 0) {
    return "";
  }
  const base = previewUrl.replace(/\/+$/u, "");
  const lines = [
    "### 目視確認対象のページ",
    "",
    "以下のページに影響する変更があります。Preview で目視確認してください。",
    "",
  ];
  for (const path of paths) {
    lines.push(`- \`${path}\` — <${base}${path}>`);
  }
  return lines.join("\n");
}

async function reverseReachable(changedFiles) {
  const sourceFiles = changedFiles.filter((file) => file.startsWith("src/"));
  if (sourceFiles.length === 0) {
    return [];
  }
  const reachesPattern = sourceFiles
    .map(
      (file) => `^${file.replaceAll(regexSpecialCharacters, String.raw`\$&`)}$`,
    )
    .join("|");
  const { output } = await cruise(
    ["src"],
    {
      baseDir: root,
      exclude: { path: excludedPath },
      reaches: { path: reachesPattern },
    },
    {},
    { tsConfig: { fileName: join(root, "tsconfig.json") } },
  );
  return output.modules.map((module) => module.source);
}

function routePages(file, logSlugs, slideIds) {
  if (!file.startsWith("src/routes/")) {
    return [];
  }
  const rest = file.slice("src/routes/".length);
  const slash = rest.lastIndexOf("/");
  const dir = slash < 0 ? "" : rest.slice(0, slash);
  const base = rest.slice(slash + 1);
  if (base === "+error.svelte") {
    return majorPages;
  }
  if (!base.startsWith("+page.") && !base.startsWith("+layout")) {
    return [];
  }
  if (dir === "") {
    return base.startsWith("+layout") ? majorPages : ["/"];
  }
  if (dir.includes("[")) {
    return dynamicPages(dir, logSlugs, slideIds);
  }
  const path = `/${dir}`;
  const child = layoutChildren[dir];
  if (!base.startsWith("+layout") || !child) {
    return [path];
  }
  return [path, ...dynamicPages(child, logSlugs, slideIds)];
}

function dynamicPages(dir, logSlugs, slideIds) {
  if (dir === "log/[slug]") {
    return logSlugs.size > 0
      ? [...logSlugs].map((slug) => `/log/${slug}`)
      : ["/log"];
  }
  if (dir === "slides/[id]") {
    return slideIds.size > 0
      ? [...slideIds].map((id) => `/slides/${id}`)
      : ["/slides"];
  }
  if (dir === "favorites/[slug]") {
    return ["/favorites"];
  }
  return [];
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const argv = process.argv.slice(2);
  const urlIndex = argv.indexOf("--preview-url");
  const previewUrl = urlIndex >= 0 ? argv[urlIndex + 1] : undefined;
  const files = readFileSync(0, "utf8")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  const paths = await detectChangedPages(files);
  if (paths.length > 0) {
    if (!previewUrl) {
      console.error("--preview-url が必要です");
      process.exitCode = 1;
    } else {
      console.log(formatPreviewPagesSection(paths, previewUrl));
    }
  }
}
