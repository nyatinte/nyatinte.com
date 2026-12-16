import { splitFrontmatter } from "../log/frontmatter";

export const SLIDE_LAYOUTS = [
  "title",
  "section",
  "center",
  "bullets",
  "code",
  "scene",
  "refs",
] as const;

export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

export interface SlideBlock {
  layout: SlideLayout;
  markdown: string;
}

const layoutLinePattern = /^layout:\s*(\S+)\s*$/u;
const fenceStartPattern = /^ {0,3}(?:(`{3,})[^`]*|(~{3,}).*)$/u;
const fenceEndPattern = /^ {0,3}(`+|~+)[ \t]*$/u;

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

export function transformSlideMarkdown(source: string) {
  const split = splitFrontmatter(source);
  const body = split ? split.body : source;
  const sections = splitSlides(body)
    .map(
      ({ layout, markdown }) =>
        `<section class="slide" data-layout="${layout}">\n\n${markdown}\n\n</section>`,
    )
    .join("\n\n");
  return split
    ? `---\n${split.frontmatter}\n---\n\n${sections}\n`
    : `${sections}\n`;
}
