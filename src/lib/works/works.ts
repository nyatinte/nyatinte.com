import type { InferOutput } from "valibot";
import {
  array,
  boolean,
  integer,
  isoDate,
  minLength,
  minValue,
  number,
  object,
  optional,
  parse,
  picklist,
  pipe,
  string,
  union,
} from "valibot";
import { ccexp } from "./entries/ccexp";
import { nyatinteCom } from "./entries/nyatinte-com";
import { pogo } from "./entries/pogo";
import { prw } from "./entries/prw";
import { screamshot } from "./entries/screamshot";
import { waddly } from "./entries/waddly";

export const worksDescription = "これまで作ったアプリやツールを置いています。";

export const workSlugSchema = picklist([
  "nyatinte-com",
  "screamshot",
  "waddly",
  "pogo",
  "prw",
  "ccexp",
]);

export const workStatusSchema = picklist(["公開中", "アーカイブ"]);

export const workLinkIconSchema = picklist([
  "github",
  "npm",
  "download",
  "x",
  "play",
  "log",
  "slide",
]);

export const workLinkSchema = object({
  href: pipe(string(), minLength(1)),
  icon: workLinkIconSchema,
  label: pipe(string(), minLength(1)),
  reload: optional(boolean()),
});

export const workImageSchema = object({
  alt: pipe(string(), minLength(1)),
  animatedSrc: optional(pipe(string(), minLength(1))),
  height: pipe(number(), integer(), minValue(1)),
  position: optional(pipe(string(), minLength(1))),
  src: pipe(string(), minLength(1)),
  width: pipe(number(), integer(), minValue(1)),
});

export const descriptionPartSchema = union([
  pipe(string(), minLength(1)),
  object({
    href: pipe(string(), minLength(1)),
    label: pipe(string(), minLength(1)),
  }),
]);

export const descriptionParagraphSchema = pipe(
  array(descriptionPartSchema),
  minLength(1),
);

export const workRepoSchema = object({
  description: pipe(string(), minLength(1)),
  language: pipe(string(), minLength(1)),
  license: pipe(string(), minLength(1)),
  name: pipe(string(), minLength(1)),
  owner: pipe(string(), minLength(1)),
  stars: optional(pipe(number(), integer(), minValue(0))),
  url: pipe(string(), minLength(1)),
});

export const workSlideSchema = object({
  description: pipe(string(), minLength(1)),
  href: pipe(string(), minLength(1)),
  image: workImageSchema,
  title: pipe(string(), minLength(1)),
});

export const workSchema = object({
  categories: pipe(array(pipe(string(), minLength(1))), minLength(1)),
  date: pipe(string(), isoDate()),
  description: pipe(array(descriptionParagraphSchema), minLength(1)),
  image: workImageSchema,
  links: array(workLinkSchema),
  reading: optional(pipe(string(), minLength(1))),
  repo: optional(workRepoSchema),
  slide: optional(workSlideSchema),
  slug: workSlugSchema,
  stack: pipe(array(pipe(string(), minLength(1))), minLength(1)),
  status: workStatusSchema,
  summary: pipe(string(), minLength(1)),
  title: pipe(string(), minLength(1)),
  year: pipe(string(), minLength(1)),
});

export type WorkSlug = InferOutput<typeof workSlugSchema>;
export type WorkStatus = InferOutput<typeof workStatusSchema>;
export type WorkLinkIcon = InferOutput<typeof workLinkIconSchema>;
export type WorkLink = InferOutput<typeof workLinkSchema>;
export type WorkImage = InferOutput<typeof workImageSchema>;
export type DescriptionPart = InferOutput<typeof descriptionPartSchema>;
export type WorkRepo = InferOutput<typeof workRepoSchema>;
export type WorkSlide = InferOutput<typeof workSlideSchema>;
export type Work = InferOutput<typeof workSchema>;

export type AdjacentWork = Pick<Work, "slug" | "title">;

export interface AdjacentWorks {
  previous: AdjacentWork | undefined;
  next: AdjacentWork | undefined;
}

export const works: Array<Work> = parse(array(workSchema), [
  nyatinteCom,
  screamshot,
  waddly,
  pogo,
  prw,
  ccexp,
]);

export function getWork(slug: string): Work | undefined {
  return works.find((work) => work.slug === slug);
}

export function adjacentWorks(slug: string): AdjacentWorks {
  const index = works.findIndex((work) => work.slug === slug);
  if (index === -1) {
    return { previous: undefined, next: undefined };
  }
  const previous = works[index - 1];
  const next = works[index + 1];
  return {
    previous: previous
      ? { slug: previous.slug, title: previous.title }
      : undefined,
    next: next ? { slug: next.slug, title: next.title } : undefined,
  };
}
