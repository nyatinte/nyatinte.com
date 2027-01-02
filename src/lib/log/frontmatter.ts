import { parse } from "yaml";
import {
  check,
  minLength,
  optional,
  pipe,
  regex,
  safeParse,
  strictObject,
  string,
  trim,
} from "valibot";
import { articleFileName } from "./file-name";

const datePattern = /^\d{4}-\d{2}-\d{2}$/u;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const lineBreakPattern = /[\r\n]/u;
const extensionPattern = /\.md$/u;
const localImagePattern =
  /^\.\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:png|jpe?g|webp|gif)$/u;

export function splitFrontmatter(source: string) {
  const normalized = source.replaceAll("\r\n", "\n");
  if (!normalized.startsWith("---\n")) {
    return null;
  }
  const end = normalized.indexOf("\n---", 4);
  if (end === -1) {
    return null;
  }
  const frontmatter = normalized.slice(4, end);
  const rest = normalized.slice(end + 4);
  const body = rest.startsWith("\n") ? rest.slice(1) : rest;
  if (!frontmatter) {
    return null;
  }
  return { body, frontmatter };
}

function isRealDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!(year && month && day)) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const singleLine = pipe(
  string(),
  trim(),
  minLength(1),
  check((value) => !lineBreakPattern.test(value), "Must be a single line"),
);

const isoDate = pipe(
  string(),
  regex(datePattern, "Use YYYY-MM-DD"),
  check(isRealDate, "Use a real calendar date"),
);

const imageReference = pipe(
  string(),
  trim(),
  minLength(1),
  check((value) => {
    if (localImagePattern.test(value)) {
      return true;
    }
    if (value.startsWith("/") && !value.startsWith("//")) {
      return true;
    }
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Use a local image, a site path, or an http(s) URL"),
);

const articleFrontmatterSchema = pipe(
  strictObject({
    date: isoDate,
    description: singleLine,
    image: optional(imageReference),
    title: singleLine,
    updated: optional(isoDate),
  }),
  check(
    (value) => value.updated === undefined || value.updated >= value.date,
    "updated must not be earlier than date",
  ),
);

export interface Article {
  body: string;
  date: string;
  description: string;
  image?: string;
  slug: string;
  title: string;
  updated?: string;
}

export function parseArticleSource(filename: string, source: string): Article {
  const slug = filename.replace(extensionPattern, "");
  if (!extensionPattern.test(filename) || !slugPattern.test(slug)) {
    throw new Error(
      `${filename}: file name must be a slug with a .md extension`,
    );
  }
  const split = splitFrontmatter(source);
  if (!split) {
    throw new Error(`${filename}: frontmatter must start and end with ---`);
  }
  let data: unknown;
  try {
    data = parse(split.frontmatter);
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid YAML";
    throw new Error(`${filename}: frontmatter YAML is invalid (${message})`, {
      cause: error,
    });
  }
  const parsed = safeParse(articleFrontmatterSchema, data);
  if (!parsed.success) {
    const details = parsed.issues
      .map((issue) => {
        const path =
          issue.path?.map((item) => item.key).join(".") || "frontmatter";
        return `${path}: ${issue.message}`;
      })
      .join("; ");
    throw new Error(`${filename}: invalid frontmatter (${details})`);
  }
  const article: Article = {
    body: split.body,
    date: parsed.output.date,
    description: parsed.output.description,
    slug,
    title: parsed.output.title,
  };
  if (parsed.output.image) {
    article.image = parsed.output.image;
  }
  if (parsed.output.updated) {
    article.updated = parsed.output.updated;
  }
  return article;
}

export function sortArticlesNewestFirst(articles: Array<Article>) {
  return [...articles].sort((left, right) => {
    const byDate = right.date.localeCompare(left.date);
    return byDate === 0 ? left.slug.localeCompare(right.slug) : byDate;
  });
}

export function articlesFromSources(sources: Record<string, string>) {
  const articles = Object.entries(sources).map(([path, source]) =>
    parseArticleSource(articleFileName(path), source),
  );
  return sortArticlesNewestFirst(articles);
}
