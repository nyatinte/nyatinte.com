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
import { splitFrontmatter } from "../log/frontmatter";
import { renderDeck } from "./render-deck";

export interface DeckMeta {
  date: string;
  description: string;
  id: string;
  image?: string;
  title: string;
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/u;
const lineBreakPattern = /[\r\n]/u;
const deckPathPattern = /(?:^|\/)([^/]+)\/index\.md$/u;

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

const deckFrontmatterSchema = strictObject({
  date: isoDate,
  description: singleLine,
  image: optional(singleLine),
  title: singleLine,
});

const rawSources = import.meta.glob<string>("../../content/slides/*/index.md", {
  eager: true,
  import: "default",
  query: "?raw",
});

function deckIdFromPath(path: string) {
  const id = path.match(deckPathPattern)?.[1];
  if (!id) {
    throw new Error(
      `${path}: deck must be at src/content/slides/<id>/index.md`,
    );
  }
  return id;
}

function parseDeckSource(path: string, source: string): DeckMeta {
  const split = splitFrontmatter(source);
  if (!split) {
    throw new Error(`${path}: frontmatter must start and end with ---`);
  }
  let data: unknown;
  try {
    data = parse(split.frontmatter);
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid YAML";
    throw new Error(`${path}: frontmatter YAML is invalid (${message})`, {
      cause: error,
    });
  }
  const parsed = safeParse(deckFrontmatterSchema, data);
  if (!parsed.success) {
    const details = parsed.issues
      .map((issue) => {
        const field =
          issue.path?.map((item) => item.key).join(".") || "frontmatter";
        return `${field}: ${issue.message}`;
      })
      .join("; ");
    throw new Error(`${path}: invalid frontmatter (${details})`);
  }
  return { id: deckIdFromPath(path), ...parsed.output };
}

const deckSources = new Map(
  Object.entries(rawSources).map(([path, source]) => [
    deckIdFromPath(path),
    source,
  ]),
);

const decks = Object.entries(rawSources)
  .map(([path, source]) => parseDeckSource(path, source))
  .sort((left, right) => {
    const byDate = right.date.localeCompare(left.date);
    return byDate === 0 ? left.id.localeCompare(right.id) : byDate;
  });

export function getAllDecks() {
  return decks;
}

export function getDeck(id: string) {
  const meta = decks.find((deck) => deck.id === id);
  if (!meta) {
    return undefined;
  }
  const source = deckSources.get(id);
  if (source === undefined) {
    throw new Error(`Slide deck source not found: ${id}`);
  }
  return { ...meta, html: renderDeck(source) };
}
