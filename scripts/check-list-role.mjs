import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const stylePattern = /<style\b[^>]*>([\s\S]*?)<\/style>/g;
const cssCommentPattern = /\/\*[\s\S]*?\*\//g;
const rulePattern = /([^{}]+)\{([^{}]+)\}/g;
const listStyleNonePattern =
  /(?:^|;)\s*list-style(?:-type)?\s*:\s*none(?:\s*!important)?\s*(?:;|$)/i;
const selectorClassPattern = /^(ol|ul)?((?:\.[a-zA-Z_-][a-zA-Z0-9_-]*)+)$/;
const excludedPrefixes = ["src/lib/slides/", "src/content/slides/"];

function parseCssMatchers(source) {
  const matchers = [];
  for (const styleMatch of source.matchAll(stylePattern)) {
    const css = styleMatch[1].replaceAll(cssCommentPattern, "");
    for (const ruleMatch of css.matchAll(rulePattern)) {
      const body = ruleMatch[2];
      if (!listStyleNonePattern.test(body)) {
        continue;
      }
      const selectorBlock = ruleMatch[1];
      const selectorPart = selectorBlock.slice(
        selectorBlock.lastIndexOf(";") + 1,
      );
      for (const candidate of selectorPart.split(",")) {
        const rawSelector = candidate.trim();
        if (!rawSelector) {
          continue;
        }
        if (/:global\(|::|\(|\[/.test(rawSelector)) {
          continue;
        }
        const stripped = rawSelector.replaceAll(/:[a-z-]+/gi, "");
        const hasCombinator = /[\s>+~]/.test(stripped);
        if (!hasCombinator) {
          if (stripped === "ol" || stripped === "ul") {
            matchers.push({ tag: stripped, classes: [], rawSelector });
            continue;
          }
          const match = stripped.match(selectorClassPattern);
          if (match) {
            matchers.push({
              tag: match[1] || null,
              classes: match[2].split(".").filter(Boolean),
              rawSelector,
            });
          }
          continue;
        }
        const rightmost = stripped
          .split(/[\s>+~]+/)
          .filter(Boolean)
          .at(-1);
        if (!rightmost) {
          continue;
        }
        const match = rightmost.match(selectorClassPattern);
        if (match) {
          matchers.push({
            tag: match[1] || null,
            classes: match[2].split(".").filter(Boolean),
            rawSelector,
          });
        }
      }
    }
  }
  return matchers;
}

function skipBraces(text, start) {
  let i = start;
  let depth = 0;
  let quote = null;
  while (i < text.length) {
    const char = text[i];
    if (quote) {
      if (char === "\\") {
        i += 2;
        continue;
      }
      if (char === quote) {
        quote = null;
      }
    } else if (char === '"' || char === "'" || char === "`") {
      quote = char;
    } else if (char === "{") {
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0) {
        return i + 1;
      }
    }
    i++;
  }
  return i;
}

function findTagEnd(text, start) {
  let i = start + 1;
  let quote = null;
  let depth = 0;
  while (i < text.length) {
    const char = text[i];
    if (quote) {
      if (char === "\\") {
        i += 2;
        continue;
      }
      if (char === quote) {
        quote = null;
      }
    } else if (char === '"' || char === "'" || char === "`") {
      quote = char;
    } else if (char === "{") {
      depth++;
    } else if (char === "}") {
      if (depth > 0) {
        depth--;
      }
    } else if (char === ">" && depth === 0) {
      return i;
    }
    i++;
  }
  return -1;
}

function parseAttributes(content) {
  const attributes = [];
  let i = 0;
  while (i < content.length) {
    while (i < content.length && /\s/.test(content[i])) {
      i++;
    }
    if (i >= content.length) {
      break;
    }
    if (content[i] === "/") {
      i++;
      continue;
    }
    if (content[i] === "{") {
      i = skipBraces(content, i);
      continue;
    }
    const nameStart = i;
    while (i < content.length && !/[\s=/>]/.test(content[i])) {
      i++;
    }
    const name = content.slice(nameStart, i);
    while (i < content.length && /\s/.test(content[i])) {
      i++;
    }
    let value = null;
    let kind = "none";
    if (content[i] === "=") {
      i++;
      while (i < content.length && /\s/.test(content[i])) {
        i++;
      }
      const char = content[i];
      if (char === '"' || char === "'") {
        const quote = char;
        i++;
        const valueStart = i;
        while (i < content.length && content[i] !== quote) {
          i++;
        }
        value = content.slice(valueStart, i);
        i++;
        kind = "string";
      } else if (char === "{") {
        const valueStart = i;
        i = skipBraces(content, i);
        value = content.slice(valueStart, i);
        kind = "expression";
      } else {
        const valueStart = i;
        while (
          i < content.length &&
          !/\s/.test(content[i]) &&
          content[i] !== "/" &&
          content[i] !== ">"
        ) {
          i++;
        }
        value = content.slice(valueStart, i);
        kind = "string";
      }
    }
    attributes.push({ name, value, kind });
  }
  return attributes;
}

function normalizeRole(attributes) {
  let role = "";
  for (const attribute of attributes) {
    if (attribute.name !== "role") {
      continue;
    }
    if (attribute.kind === "expression") {
      role = attribute.value.slice(1, -1).trim();
    } else if (attribute.kind === "string") {
      role = attribute.value.trim();
    } else {
      role = "";
    }
  }
  return role;
}

function parseClasses(attributes) {
  const classes = new Set();
  for (const attribute of attributes) {
    if (attribute.name !== "class" || attribute.kind !== "string") {
      continue;
    }
    for (const token of attribute.value.split(/\s+/)) {
      if (!token) {
        continue;
      }
      if (token.includes("{") || token.includes("}")) {
        continue;
      }
      classes.add(token);
    }
  }
  return classes;
}

function collectTags(markup) {
  const tags = [];
  let i = 0;
  while (i < markup.length) {
    const char = markup[i];
    if (char === "{") {
      i = skipBraces(markup, i);
      continue;
    }
    if (char === "<") {
      let tag = null;
      if (
        markup.startsWith("<ol", i) &&
        /^[\s/>]/.test(markup.slice(i + 3, i + 4))
      ) {
        tag = "ol";
      } else if (
        markup.startsWith("<ul", i) &&
        /^[\s/>]/.test(markup.slice(i + 3, i + 4))
      ) {
        tag = "ul";
      }
      if (tag) {
        const end = findTagEnd(markup, i);
        if (end !== -1) {
          tags.push({
            tag,
            index: i,
            text: markup.slice(i, end + 1),
          });
          i = end + 1;
          continue;
        }
      }
    }
    i++;
  }
  return tags;
}

function blankOut(match) {
  return match.replaceAll(/[^\n]/g, " ");
}

export function checkSvelteListRole(source, filePath = "<input>") {
  const matchers = parseCssMatchers(source);
  if (matchers.length === 0) {
    return [];
  }
  const markup = source
    .replaceAll(/<script\b[^>]*>[\s\S]*?<\/script>/g, blankOut)
    .replaceAll(/<style\b[^>]*>[\s\S]*?<\/style>/g, blankOut)
    .replaceAll(/<!--[\s\S]*?-->/g, blankOut);
  const violations = [];
  for (const extracted of collectTags(markup)) {
    const attributes = parseAttributes(extracted.text.slice(3, -1));
    if (normalizeRole(attributes)) {
      continue;
    }
    const classes = parseClasses(attributes);
    const matched = matchers.find(
      (matcher) =>
        (!matcher.tag || matcher.tag === extracted.tag) &&
        matcher.classes.every((name) => classes.has(name)),
    );
    if (!matched) {
      continue;
    }
    const line = source.slice(0, extracted.index).split("\n").length;
    violations.push({
      file: filePath,
      line,
      tag: extracted.tag,
      selector: matched.rawSelector,
    });
  }
  return violations;
}

function collectSvelteFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSvelteFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".svelte")) {
      files.push(fullPath);
    }
  }
  return files;
}

export function checkListRoleInDir(rootDir = process.cwd()) {
  const srcDir = join(rootDir, "src");
  if (!existsSync(srcDir)) {
    return [];
  }
  const entries = collectSvelteFiles(srcDir)
    .map((absPath) => ({
      absPath,
      relPath: relative(rootDir, absPath).split(sep).join("/"),
    }))
    .filter(
      ({ relPath }) =>
        !excludedPrefixes.some((prefix) => relPath.startsWith(prefix)),
    )
    .sort((a, b) =>
      a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0,
    );
  const violations = [];
  for (const { absPath, relPath } of entries) {
    violations.push(
      ...checkSvelteListRole(readFileSync(absPath, "utf8"), relPath),
    );
  }
  return violations;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const rootDir = process.argv[2] ?? process.cwd();
    const violations = checkListRoleInDir(rootDir);
    for (const violation of violations) {
      console.error(
        `${violation.file}:${violation.line}: <${violation.tag}> (${violation.selector}) に role="list" がありません`,
      );
    }
    if (violations.length > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`リストの role チェックに失敗しました: ${error.message}`);
    process.exitCode = 1;
  }
}
