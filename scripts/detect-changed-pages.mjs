import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { cruise } from "dependency-cruiser";
import { ARTICLE_DIRECTIVES } from "../src/lib/log/article-directives.ts";

const root = resolve(import.meta.dirname, "..");
const majorPages = ["/", "/favorites", "/log", "/pogo", "/slides"];
const layoutPages = {
  "src/layouts/BaseLayout.astro": majorPages,
  "src/layouts/SlideLayout.astro": ["/slides"],
};
const astroImportPatterns = [
  /\bfrom\s*["']([^"']+)["']/gu,
  /\bimport\s*\(\s*["']([^"']+)["']\s*\)/gu,
  /\bimport\s+["']([^"']+)["']/gu,
];
const importSuffixes = [
  "",
  ".ts",
  ".astro",
  ".css",
  ".json",
  ".js",
  ".mjs",
  "/index.ts",
  "/index.astro",
];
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
  const reached = new Set([
    ...sourceFiles,
    ...output.modules.map((module) => module.source),
  ]);
  // dependency-cruiser は .astro を解析できないので、ページとレイアウトの import を
  // ここで辿り直して逆依存の到達範囲に加える。
  const astroEdges = new Map(
    listAstroFiles().map((file) => [file, astroImports(file)]),
  );
  let grew = true;
  while (grew) {
    grew = false;
    for (const [file, imports] of astroEdges) {
      if (reached.has(file)) {
        continue;
      }
      if (imports.some((target) => reached.has(target))) {
        reached.add(file);
        grew = true;
      }
    }
  }
  return [...reached];
}

function listAstroFiles() {
  return readdirSync(join(root, "src"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".astro"))
    .map((entry) =>
      relative(root, join(entry.parentPath, entry.name)).split(sep).join("/"),
    );
}

function astroImports(file) {
  const source = readFileSync(join(root, file), "utf8");
  const specifiers = new Set();
  for (const pattern of astroImportPatterns) {
    for (const match of source.matchAll(pattern)) {
      specifiers.add(match[1]);
    }
  }
  const imports = [];
  for (const specifier of specifiers) {
    const target = resolveAstroImport(file, specifier);
    if (target !== null) {
      imports.push(target);
    }
  }
  return imports;
}

function resolveAstroImport(file, specifier) {
  if (!specifier.startsWith(".")) {
    return null;
  }
  const base = posix.join(posix.dirname(file), specifier);
  for (const suffix of importSuffixes) {
    const candidate = `${base}${suffix}`;
    const path = join(root, candidate);
    if (existsSync(path) && statSync(path).isFile()) {
      return candidate;
    }
  }
  return null;
}

function routePages(file, logSlugs, slideIds) {
  const layout = layoutPages[file];
  if (layout) {
    return layout;
  }
  if (!file.startsWith("src/pages/") || !file.endsWith(".astro")) {
    return [];
  }
  const rest = file.slice("src/pages/".length, -".astro".length);
  const slash = rest.lastIndexOf("/");
  const dir = slash < 0 ? "" : rest.slice(0, slash);
  const base = rest.slice(slash + 1);
  if (base === "404") {
    return majorPages;
  }
  if (base === "index") {
    return [dir === "" ? "/" : `/${dir}`];
  }
  if (base.includes("[")) {
    return dynamicPages(`${dir}/${base}`, logSlugs, slideIds);
  }
  return [dir === "" ? `/${base}` : `/${dir}/${base}`];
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
  return [`/${dir.slice(0, dir.indexOf("/"))}`];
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
