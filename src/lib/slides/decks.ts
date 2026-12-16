import type { Component } from "svelte";
import { parse } from "yaml";
import z from "zod/v4";
import { splitFrontmatter } from "../log/frontmatter";

export const SLIDE_THEMES = ["dark", "light"] as const;

export type SlideTheme = (typeof SLIDE_THEMES)[number];

export interface DeckMeta {
  date: string;
  description: string;
  id: string;
  theme: SlideTheme;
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

const singleLine = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !lineBreakPattern.test(value), {
    message: "Must be a single line",
  });

const isoDate = z
  .string()
  .regex(datePattern, "Use YYYY-MM-DD")
  .refine(isRealDate, "Use a real calendar date");

const deckFrontmatterSchema = z
  .object({
    date: isoDate,
    description: singleLine,
    theme: z.enum(SLIDE_THEMES).default("dark"),
    title: singleLine,
  })
  .strict();

const rawSources = import.meta.glob<string>("../../content/slides/*/index.md", {
  eager: true,
  import: "default",
  query: "?raw",
});

const deckModules = import.meta.glob<{ default: Component }>(
  "../../content/slides/*/index.md",
  { eager: true },
);

function deckId(path: string) {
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
  const parsed = deckFrontmatterSchema.safeParse(data);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => {
        const field = issue.path.join(".") || "frontmatter";
        return `${field}: ${issue.message}`;
      })
      .join("; ");
    throw new Error(`${path}: invalid frontmatter (${details})`);
  }
  return { id: deckId(path), ...parsed.data };
}

const decks = Object.entries(rawSources)
  .map(([path, source]) => parseDeckSource(path, source))
  .sort((left, right) => {
    const byDate = right.date.localeCompare(left.date);
    return byDate === 0 ? left.id.localeCompare(right.id) : byDate;
  });

const deckComponents = new Map(
  Object.entries(deckModules).map(([path, module]) => [
    deckId(path),
    module.default,
  ]),
);

export function getAllDecks() {
  return decks;
}

export function getDeck(id: string) {
  const meta = decks.find((deck) => deck.id === id);
  if (!meta) {
    return undefined;
  }
  const component = deckComponents.get(id);
  if (!component) {
    throw new Error(`Slide deck component not found: ${id}`);
  }
  return { ...meta, component };
}
