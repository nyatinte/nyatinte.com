import { splitFrontmatter } from "../log/frontmatter";
import { assertSlideIcon, renderSlideIcon } from "./icons";
import { parseSequence, renderSequence } from "./sequence";

export const SLIDE_LAYOUTS = [
  "title",
  "section",
  "center",
  "bullets",
  "code",
  "scene",
  "refs",
  "flow",
  "number",
  "sequence",
  "pogo",
  "nextjs-mcp",
  "llm-tips",
] as const;

export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

export interface SlideBlock {
  layout: SlideLayout;
  markdown: string;
}

const layoutLinePattern = /^layout:\s*(\S+)\s*$/u;
const fenceStartPattern = /^ {0,3}(?:(`{3,})[^`]*|(~{3,}).*)$/u;
const fenceEndPattern = /^ {0,3}(`+|~+)[ \t]*$/u;
const iconShortcodePattern = /:i-([a-z0-9-]+):/gu;
const highlightPattern = /==([^=\n]+?)==/gu;
const iconStart = "\uE000";
const iconEnd = "\uE001";
const highlightStart = "\uE002";
const highlightEnd = "\uE003";
const iconMarkerPattern = /\uE000([a-z0-9-]+)\uE001/gu;
const sequenceFenceStart = /^```sequence\s*$/u;
const sequenceFenceEnd = /^```\s*$/u;
const inlineCodePattern = /(`+)[^`]*?\1/gu;
const slideSectionPattern =
  /<section class="slide"[^>]*\bdata-page="(\d+)"[^>]*>[\s\S]*?<\/section>/gu;
const slideMediaTokenPattern =
  /<(pre|code)\b[^>]*>[\s\S]*?<\/\1>|<video\b[^>]*>|<source\b[^>]*>|<img\b[^>]*>/gu;
const mediaSourceAttributePattern = /\ssrc=/gu;
const mediaPosterAttributePattern = /\sposter=/gu;
const tagEndPattern = /(\s*\/?>)$/u;

interface OpenFence {
  char: string;
  length: number;
}

function isSlideLayout(value: string): value is SlideLayout {
  return (SLIDE_LAYOUTS as ReadonlyArray<string>).includes(value);
}

function closesFence(line: string, openFence: OpenFence) {
  const match = line.match(fenceEndPattern);
  const fence = match?.[1] ?? "";
  return fence[0] === openFence.char && fence.length >= openFence.length;
}

function toSlideBlock(lines: Array<string>): SlideBlock {
  const firstContentIndex = lines.findIndex((line) => line.trim() !== "");
  const firstLine = lines[firstContentIndex]?.trim() ?? "";
  const match = firstLine.match(layoutLinePattern);
  if (!match) {
    return { layout: "bullets", markdown: lines.join("\n").trim() };
  }
  const layout = match[1] ?? "";
  if (!isSlideLayout(layout)) {
    throw new Error(`Unknown slide layout: ${layout}`);
  }
  return {
    layout,
    markdown: lines
      .slice(firstContentIndex + 1)
      .join("\n")
      .trim(),
  };
}

export function splitSlides(body: string): Array<SlideBlock> {
  const lines = body.replaceAll("\r\n", "\n").split("\n");
  const chunks: Array<Array<string>> = [[]];
  let openFence: OpenFence | null = null;
  for (const line of lines) {
    const current = chunks.at(-1);
    if (openFence) {
      current?.push(line);
      if (closesFence(line, openFence)) {
        openFence = null;
      }
      continue;
    }
    const fenceMatch = line.match(fenceStartPattern);
    const opening = fenceMatch?.[1] ?? fenceMatch?.[2];
    if (opening) {
      openFence = { char: opening[0] ?? "", length: opening.length };
      current?.push(line);
      continue;
    }
    if (line === "---") {
      chunks.push([]);
      continue;
    }
    current?.push(line);
  }
  const blocks: Array<SlideBlock> = [];
  for (const chunk of chunks) {
    if (chunk.every((line) => line.trim() === "")) {
      continue;
    }
    blocks.push(toSlideBlock(chunk));
  }
  return blocks;
}

function decorateText(text: string) {
  return text
    .replaceAll(iconShortcodePattern, (_, name: string) => {
      assertSlideIcon(name);
      return `${iconStart}${name}${iconEnd}`;
    })
    .replaceAll(
      highlightPattern,
      (_, content: string) => `${highlightStart}${content}${highlightEnd}`,
    );
}

function setTagAttribute(tag: string, name: string, value: string) {
  const pattern = new RegExp(`\\s${name}="[^"]*"`, "u");
  if (pattern.test(tag)) {
    return tag.replace(pattern, ` ${name}="${value}"`);
  }
  return tag.replace(tagEndPattern, ` ${name}="${value}"$1`);
}

function deferMediaTag(tag: string) {
  const deferred = tag
    .replaceAll(mediaSourceAttributePattern, " data-src=")
    .replaceAll(mediaPosterAttributePattern, " data-poster=");
  if (deferred.startsWith("<img")) {
    return setTagAttribute(
      setTagAttribute(deferred, "loading", "lazy"),
      "decoding",
      "async",
    );
  }
  if (deferred.startsWith("<source")) {
    return deferred;
  }
  return setTagAttribute(deferred, "preload", "none");
}

function prioritizeMediaTag(tag: string) {
  if (!tag.startsWith("<img")) {
    return tag;
  }
  return setTagAttribute(
    setTagAttribute(tag, "loading", "eager"),
    "fetchpriority",
    "high",
  );
}

function deferInactiveSlideMedia(html: string) {
  return html.replaceAll(slideSectionPattern, (section, page: string) => {
    const transform = Number(page) > 1 ? deferMediaTag : prioritizeMediaTag;
    return section.replaceAll(
      slideMediaTokenPattern,
      (token: string, preformatted: string | undefined) =>
        preformatted ? token : transform(token),
    );
  });
}

export function renderSlideDecorations(html: string) {
  return deferInactiveSlideMedia(html)
    .replaceAll(iconMarkerPattern, (_, name: string) => renderSlideIcon(name))
    .replaceAll(highlightStart, "<mark>")
    .replaceAll(highlightEnd, "</mark>");
}

function decorateLine(line: string) {
  let result = "";
  let cursor = 0;
  for (const match of line.matchAll(inlineCodePattern)) {
    result += decorateText(line.slice(cursor, match.index)) + match[0];
    cursor = match.index + match[0].length;
  }
  return result + decorateText(line.slice(cursor));
}

export function decorateSlideMarkdown(markdown: string) {
  let openFence: OpenFence | null = null;
  return markdown
    .split("\n")
    .map((line) => {
      if (openFence) {
        if (closesFence(line, openFence)) {
          openFence = null;
        }
        return line;
      }
      const fenceMatch = line.match(fenceStartPattern);
      const opening = fenceMatch?.[1] ?? fenceMatch?.[2];
      if (opening) {
        openFence = { char: opening[0] ?? "", length: opening.length };
        return line;
      }
      return decorateLine(line);
    })
    .join("\n");
}

export function renderSequenceBlocks(markdown: string) {
  const output: Array<string> = [];
  let body: Array<string> | null = null;
  for (const line of markdown.split("\n")) {
    if (body) {
      if (sequenceFenceEnd.test(line)) {
        output.push(
          "",
          renderSequence(parseSequence(body.join("\n")), decorateText),
          "",
        );
        body = null;
      } else {
        body.push(line);
      }
      continue;
    }
    if (sequenceFenceStart.test(line)) {
      body = [];
      continue;
    }
    output.push(line);
  }
  if (body) {
    throw new Error("Unclosed sequence block");
  }
  return output.join("\n");
}

export function transformSlideMarkdown(source: string) {
  const split = splitFrontmatter(source);
  const body = split ? split.body : source;
  const slides = splitSlides(body);
  const sections = slides
    .map(
      ({ layout, markdown }, index) =>
        `<section class="slide" data-layout="${layout}" data-page="${index + 1}" data-total="${slides.length}"${index === 0 ? ' data-active="true"' : ""}>\n\n${renderSequenceBlocks(decorateSlideMarkdown(markdown))}\n\n</section>`,
    )
    .join("\n\n");
  return split
    ? `---\n${split.frontmatter}\n---\n\n${sections}\n`
    : `${sections}\n`;
}
