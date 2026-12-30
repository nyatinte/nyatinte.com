import z from "zod/v4";
import { ccexp } from "./entries/ccexp";
import { nyatinteCom } from "./entries/nyatinte-com";
import { pogo } from "./entries/pogo";
import { prw } from "./entries/prw";
import { screamshot } from "./entries/screamshot";
import { waddly } from "./entries/waddly";

export const workSlugSchema = z.enum([
  "nyatinte-com",
  "screamshot",
  "waddly",
  "pogo",
  "prw",
  "ccexp",
]);

export const workStatusSchema = z.enum(["公開中", "アーカイブ"]);

export const workLinkIconSchema = z.enum([
  "github",
  "npm",
  "download",
  "x",
  "play",
  "log",
  "slide",
]);

export const workLinkSchema = z.object({
  href: z.string().min(1),
  icon: workLinkIconSchema,
  label: z.string().min(1),
  reload: z.boolean().optional(),
});

export const workImageSchema = z.object({
  alt: z.string().min(1),
  animatedSrc: z.string().min(1).optional(),
  height: z.number().int().positive(),
  position: z.string().min(1).optional(),
  src: z.string().min(1),
  width: z.number().int().positive(),
});

export const descriptionPartSchema = z.union([
  z.string().min(1),
  z.object({ href: z.string().min(1), label: z.string().min(1) }),
]);

export const descriptionParagraphSchema = z.array(descriptionPartSchema).min(1);

export const workRepoSchema = z.object({
  description: z.string().min(1),
  language: z.string().min(1),
  license: z.string().min(1),
  name: z.string().min(1),
  owner: z.string().min(1),
  stars: z.number().int().nonnegative().optional(),
  url: z.string().min(1),
});

export const workSlideSchema = z.object({
  description: z.string().min(1),
  href: z.string().min(1),
  image: workImageSchema,
  title: z.string().min(1),
});

export const workInputSchema = z.object({
  categories: z.array(z.string().min(1)).min(1),
  date: z.string().min(1),
  description: z.array(descriptionParagraphSchema).min(1),
  image: workImageSchema,
  links: z.array(workLinkSchema),
  reading: z.string().min(1).optional(),
  repo: workRepoSchema.optional(),
  slide: workSlideSchema.optional(),
  slug: workSlugSchema,
  stack: z.array(z.string().min(1)).min(1),
  status: workStatusSchema,
  summary: z.string().min(1),
  title: z.string().min(1),
  year: z.string().min(1),
});

export const workSchema = workInputSchema.extend({
  catalogNo: z.string().regex(/^\d{2}$/),
});

export type WorkSlug = z.infer<typeof workSlugSchema>;
export type WorkStatus = z.infer<typeof workStatusSchema>;
export type WorkLinkIcon = z.infer<typeof workLinkIconSchema>;
export type WorkLink = z.infer<typeof workLinkSchema>;
export type WorkImage = z.infer<typeof workImageSchema>;
export type DescriptionPart = z.infer<typeof descriptionPartSchema>;
export type WorkRepo = z.infer<typeof workRepoSchema>;
export type WorkSlide = z.infer<typeof workSlideSchema>;
export type WorkInput = z.infer<typeof workInputSchema>;
export type Work = z.infer<typeof workSchema>;

export type AdjacentWork = Pick<Work, "slug" | "title">;

export interface AdjacentWorks {
  previous: AdjacentWork | undefined;
  next: AdjacentWork | undefined;
}

const entries = z
  .array(workInputSchema)
  .parse([nyatinteCom, screamshot, waddly, pogo, prw, ccexp]);

export const works: Array<Work> = entries.map((work, index) => ({
  ...work,
  catalogNo: String(index + 1).padStart(2, "0"),
}));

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
