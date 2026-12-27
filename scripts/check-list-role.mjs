import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "svelte/compiler";

const excludedPrefixes = ["src/lib/slides/", "src/content/slides/"];

function hasListStyleNone(block) {
  return (
    block?.children.some(
      (node) =>
        node.type === "Declaration" &&
        (node.property === "list-style" ||
          node.property === "list-style-type") &&
        /^none(?:\s*!important)?$/i.test(node.value.trim()),
    ) ?? false
  );
}

function isUnsupportedSelector(node) {
  if (
    node.type === "AttributeSelector" ||
    node.type === "PseudoElementSelector"
  ) {
    return true;
  }
  return (
    node.type === "PseudoClassSelector" &&
    (node.name === "global" || node.args !== null)
  );
}

function compoundFromSelectors(selectors) {
  let tag = null;
  const classes = [];
  let hasNesting = false;
  for (const selector of selectors) {
    if (selector.type === "TypeSelector") {
      if (selector.name !== "ol" && selector.name !== "ul") {
        return null;
      }
      tag = selector.name;
    } else if (selector.type === "ClassSelector") {
      classes.push(selector.name);
    } else if (selector.type === "PseudoClassSelector") {
      if (selector.name === "global" || selector.args !== null) {
        return null;
      }
    } else if (selector.type === "NestingSelector") {
      hasNesting = true;
    } else {
      return null;
    }
  }
  if (!hasNesting && !tag && classes.length === 0) {
    return null;
  }
  return { tag, classes, hasNesting };
}

function resolveCompounds(selectorList, parentCompounds) {
  const compounds = [];
  for (const complex of selectorList?.children ?? []) {
    const selectors = complex.children.flatMap((child) =>
      child.selectors ? child.selectors : [],
    );
    if (selectors.some((selector) => isUnsupportedSelector(selector))) {
      continue;
    }
    const rightmost = complex.children.at(-1)?.selectors ?? [];
    const own = compoundFromSelectors(rightmost);
    if (!own) {
      continue;
    }
    if (own.hasNesting) {
      for (const parent of parentCompounds) {
        compounds.push({
          tag: own.tag ?? parent.tag,
          classes: [...new Set([...parent.classes, ...own.classes])],
        });
      }
    } else {
      compounds.push({ tag: own.tag, classes: own.classes });
    }
  }
  return compounds;
}

function collectMatchers(node, parentCompounds, matchers, source) {
  if (!node) {
    return;
  }
  if (node.type === "Rule") {
    const compounds = resolveCompounds(node.prelude, parentCompounds);
    if (hasListStyleNone(node.block)) {
      for (const compound of compounds) {
        matchers.push({
          ...compound,
          rawSelector: source.slice(node.start, node.end).split("{")[0].trim(),
        });
      }
    }
    for (const child of node.block?.children ?? []) {
      collectMatchers(child, compounds, matchers, source);
    }
    return;
  }
  if (node.type === "Atrule") {
    for (const child of node.block?.children ?? []) {
      collectMatchers(child, parentCompounds, matchers, source);
    }
    return;
  }
  if (node.type === "StyleSheet") {
    for (const child of node.children ?? []) {
      collectMatchers(child, parentCompounds, matchers, source);
    }
  }
}

function attributeText(value) {
  if (!Array.isArray(value)) {
    return "";
  }
  return value
    .map((part) => {
      if (part.type === "Text") {
        return part.data;
      }
      return `{${part.type}}`;
    })
    .join("");
}

function elementRoles(element) {
  let role = "";
  for (const attribute of element.attributes ?? []) {
    if (attribute.type === "Attribute" && attribute.name === "role") {
      role = attributeText(attribute.value).trim();
    }
  }
  return role;
}

function elementClasses(element) {
  const classes = new Set();
  for (const attribute of element.attributes ?? []) {
    if (attribute.type !== "Attribute" || attribute.name !== "class") {
      continue;
    }
    for (const token of attributeText(attribute.value).split(/\s+/)) {
      if (token && !token.includes("{") && !token.includes("}")) {
        classes.add(token);
      }
    }
  }
  return classes;
}

function collectElements(node, elements) {
  if (!node || typeof node !== "object") {
    return;
  }
  if (
    node.type === "RegularElement" &&
    (node.name === "ol" || node.name === "ul")
  ) {
    elements.push(node);
  }
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        collectElements(item, elements);
      }
    } else if (value && typeof value === "object" && value.type) {
      collectElements(value, elements);
    }
  }
}

export function checkSvelteListRole(source, filePath = "<input>") {
  const ast = parse(source, { modern: true });
  const matchers = [];
  collectMatchers(ast.css, [], matchers, source);
  if (matchers.length === 0) {
    return [];
  }
  const elements = [];
  collectElements(ast.fragment, elements);
  const violations = [];
  for (const element of elements) {
    if (elementRoles(element)) {
      continue;
    }
    const classes = elementClasses(element);
    const matched = matchers.find(
      (matcher) =>
        (!matcher.tag || matcher.tag === element.name) &&
        matcher.classes.every((name) => classes.has(name)),
    );
    if (!matched) {
      continue;
    }
    violations.push({
      file: filePath,
      line: source.slice(0, element.start).split("\n").length,
      tag: element.name,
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
