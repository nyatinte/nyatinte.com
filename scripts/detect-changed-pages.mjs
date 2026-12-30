import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "..");
const majorPages = ["/", "/log", "/favorites", "/pogo", "/slides"];
const codeExtensions = [".ts", ".js", ".svelte", ".css"];

const importFromPattern = /\bfrom\s*["']([^"']+)["']/g;
const sideEffectImportPattern = /\bimport\s+["']([^"']+)["']/g;
const dynamicImportPattern = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
const cssImportPattern = /@import\s+(?:url\(\s*)?["']([^"']+)["']/g;
const specifierPatterns = [
  importFromPattern,
  sideEffectImportPattern,
  dynamicImportPattern,
  cssImportPattern,
];

export function detectChangedPages(changedFiles) {
  const relevant = changedFiles.filter(isUiRelevantFile);
  const paths = new Set();
  const changedLogSlugs = new Set();
  const changedSlideIds = new Set();
  const seeds = [];

  for (const file of relevant) {
    if (
      file === "src/app.html" ||
      file.startsWith("static/images/") ||
      file.startsWith("static/fonts/")
    ) {
      for (const page of majorPages) {
        paths.add(page);
      }
    } else if (file.startsWith("src/content/log/")) {
      const slug = firstPathSegment(file, "src/content/log/");
      changedLogSlugs.add(slug);
      paths.add("/log");
      paths.add(`/log/${slug}`);
    } else if (file.startsWith("src/content/slides/")) {
      const id = firstPathSegment(file, "src/content/slides/");
      changedSlideIds.add(id);
      paths.add("/slides");
      paths.add(`/slides/${id}`);
    } else if (file.startsWith("src/")) {
      seeds.push(file);
    }
  }

  const known = knownFiles();
  for (const file of reachable(
    seeds.filter((seed) => known.has(seed)),
    reverseGraph(),
  )) {
    for (const page of routeMap(file, changedLogSlugs, changedSlideIds)) {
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

function isUiRelevantFile(file) {
  if (
    !file.startsWith("src/") &&
    !file.startsWith("static/images/") &&
    !file.startsWith("static/fonts/")
  ) {
    return false;
  }
  if (/\.(?:test|spec)\.[^/]+$/u.test(file)) {
    return false;
  }
  if (
    file.startsWith("src/lib/server/mcp/") ||
    file.startsWith("src/routes/mcp/") ||
    file.startsWith("src/routes/llms.txt/") ||
    file.startsWith("src/routes/sitemap.xml/") ||
    file.startsWith("src/routes/log/rss.xml/")
  ) {
    return false;
  }
  return true;
}

function firstPathSegment(file, prefix) {
  return file.slice(prefix.length).split("/")[0];
}

function routeMap(file, changedLogSlugs, changedSlideIds) {
  if (!file.startsWith("src/routes/")) {
    return [];
  }
  const rest = file.slice("src/routes/".length);
  const dir = dirname(rest);
  const base = basename(rest);

  if (dir === ".") {
    if (base.startsWith("+layout.") || base === "+error.svelte") {
      return majorPages;
    }
    if (base.startsWith("+page.")) {
      return ["/"];
    }
    return [];
  }
  if (dir === "favorites") {
    if (base.startsWith("+layout.") || base.startsWith("+page.")) {
      return ["/favorites"];
    }
    return [];
  }
  if (dir === "favorites/[slug]" && base.startsWith("+page.")) {
    const slug = firstFavoriteSlug();
    return slug ? [`/favorites/${slug}`] : [];
  }
  if (dir === "log") {
    if (base.startsWith("+layout.")) {
      return ["/log", `/log/${representativeLogSlug()}`];
    }
    if (base.startsWith("+page.")) {
      return ["/log"];
    }
    return [];
  }
  if (dir === "log/[slug]" && base.startsWith("+page.")) {
    return logArticlePaths(changedLogSlugs);
  }
  if (dir === "pogo" && base.startsWith("+page.")) {
    return ["/pogo"];
  }
  if (dir === "slides") {
    if (base.startsWith("+layout.") || base.startsWith("+page.")) {
      return ["/slides"];
    }
    return [];
  }
  if (
    dir === "slides/[id]" &&
    (base.startsWith("+page.") || base === "+layout@.svelte")
  ) {
    return slideDeckPaths(changedSlideIds);
  }
  return [];
}

function logArticlePaths(changedLogSlugs) {
  const slugs =
    changedLogSlugs.size > 0 ? [...changedLogSlugs] : [representativeLogSlug()];
  return slugs.map((slug) => `/log/${slug}`);
}

function slideDeckPaths(changedSlideIds) {
  const ids =
    changedSlideIds.size > 0 ? [...changedSlideIds] : [representativeSlideId()];
  return ids.map((id) => `/slides/${id}`);
}

function firstFavoriteSlug() {
  const file = join(root, "src/lib/favorites/favorites.ts");
  const content = readFileSync(file, "utf8");
  return /slug:\s*"([^"]+)"/u.exec(content)?.[1];
}

function representativeLogSlug() {
  return contentDirNames("log")[0];
}

function representativeSlideId() {
  return contentDirNames("slides")[0];
}

function contentDirNames(subdir) {
  const dir = join(root, "src/content", subdir);
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
}

function reachable(changedCodeFiles, graph) {
  const visited = new Set();
  const queue = changedCodeFiles.slice();
  for (const file of queue) {
    visited.add(file);
  }
  for (let index = 0; index < queue.length; index++) {
    const importers = graph.get(queue[index]);
    if (!importers) {
      continue;
    }
    for (const importer of importers) {
      if (visited.has(importer)) {
        continue;
      }
      visited.add(importer);
      queue.push(importer);
    }
  }
  return visited;
}

let knownCache;
function knownFiles() {
  if (!knownCache) {
    knownCache = new Set(walkCodeFiles());
  }
  return knownCache;
}

let graphCache;
function reverseGraph() {
  if (!graphCache) {
    graphCache = buildReverseGraph([...knownFiles()]);
  }
  return graphCache;
}

function buildReverseGraph(files) {
  const known = knownFiles();
  const graph = new Map();
  for (const file of files) {
    for (const specifier of extractSpecifiers(file)) {
      const imported = resolveImport(specifier, file);
      if (!imported || !known.has(imported)) {
        continue;
      }
      const importers = graph.get(imported) ?? new Set();
      importers.add(file);
      graph.set(imported, importers);
    }
  }
  return graph;
}

function extractSpecifiers(file) {
  const content = readFileSync(join(root, file), "utf8");
  const specifiers = [];
  for (const pattern of specifierPatterns) {
    for (const match of content.matchAll(pattern)) {
      if (match[1]) {
        specifiers.push(match[1]);
      }
    }
  }
  return specifiers;
}

function resolveImport(specifier, fromFile) {
  const clean = specifier.split(/[?#]/u)[0];
  let base;
  if (clean.startsWith("$lib/")) {
    base = `src/lib/${clean.slice("$lib/".length)}`;
  } else if (clean.startsWith("./") || clean.startsWith("../")) {
    base = relative(
      root,
      resolve(dirname(join(root, fromFile)), clean),
    ).replaceAll("\\", "/");
  } else {
    return null;
  }
  for (const candidate of completionCandidates(base)) {
    if (knownFiles().has(candidate)) {
      return candidate;
    }
  }
  return null;
}

function completionCandidates(base) {
  const candidates = [base];
  for (const ext of codeExtensions) {
    candidates.push(`${base}${ext}`, `${base}/index${ext}`);
  }
  return candidates;
}

function walkCodeFiles(dir = join(root, "src")) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkCodeFiles(full));
    } else if (entry.isFile() && isCodeFile(entry.name)) {
      files.push(relative(root, full).replaceAll("\\", "/"));
    }
  }
  return files;
}

function isCodeFile(name) {
  if (name.endsWith(".d.ts")) {
    return false;
  }
  const dot = name.lastIndexOf(".");
  if (dot === -1) {
    return false;
  }
  return codeExtensions.includes(name.slice(dot));
}

function parseArgs(argv) {
  let previewUrl;
  let base;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--preview-url") {
      previewUrl = argv[index + 1];
      index += 1;
    } else if (arg === "--base") {
      base = argv[index + 1];
      index += 1;
    }
  }
  return { base, previewUrl };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const { base, previewUrl } = parseArgs(process.argv.slice(2));
  const raw = base
    ? execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
        cwd: root,
        encoding: "utf8",
      })
    : readFileSync(0, "utf8");
  const files = raw
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  const paths = detectChangedPages(files);
  if (paths.length > 0) {
    if (!previewUrl) {
      console.error("--preview-url が必要です");
      process.exitCode = 1;
    } else {
      console.log(formatPreviewPagesSection(paths, previewUrl));
    }
  }
}
