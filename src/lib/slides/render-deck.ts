import rehypeRaw from "rehype-raw";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { splitFrontmatter } from "../log/frontmatter";
import {
  decorateSlideMarkdown,
  renderSequenceBlocks,
  renderSlideDecorations,
  splitSlides,
} from "./parser";

type DeckPropertyValue =
  | Array<string | number>
  | boolean
  | number
  | string
  | null
  | undefined;

interface DeckNode {
  children?: Array<DeckNode>;
  properties?: Record<string, DeckPropertyValue>;
  tagName?: string;
  type: string;
  value?: string;
}

interface MediaOptions {
  deferred: boolean;
}

function visit(node: DeckNode, action: (node: DeckNode) => void) {
  action(node);
  for (const child of node.children ?? []) {
    visit(child, action);
  }
}

function deferAttribute(
  properties: Record<string, DeckPropertyValue>,
  name: string,
  deferredName: string,
) {
  const value = properties[name];
  if (typeof value === "string") {
    properties[deferredName] = value;
    delete properties[name];
  }
}

function stripTrailingNewline(node: DeckNode) {
  const [child] = node.children ?? [];
  if (
    node.children?.length === 1 &&
    child?.type === "text" &&
    child.value?.endsWith("\n")
  ) {
    child.value = child.value.slice(0, -1);
  }
}

function rehypeDeckMedia(options: MediaOptions) {
  return (tree: DeckNode) => {
    visit(tree, (node) => {
      if (node.type !== "element" || !node.properties) {
        return;
      }
      if (node.tagName === "video" || node.tagName === "source") {
        if (options.deferred) {
          deferAttribute(node.properties, "src", "dataSrc");
        }
        if (node.tagName === "video" && options.deferred) {
          deferAttribute(node.properties, "poster", "dataPoster");
          node.properties.preload = "none";
        }
        return;
      }
      if (node.tagName === "img") {
        if (options.deferred) {
          deferAttribute(node.properties, "src", "dataSrc");
          node.properties.loading = "lazy";
          node.properties.decoding = "async";
        } else {
          node.properties.loading = "eager";
          node.properties.fetchpriority = "high";
        }
        return;
      }
      if (node.tagName === "code") {
        stripTrailingNewline(node);
      }
    });
  };
}

function renderSlide(markdown: string, deferred: boolean) {
  const processor = unified()
    .use(remarkParse)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeDeckMedia, { deferred })
    .use(rehypeStringify);
  return String(processor.processSync(markdown));
}

export function renderDeck(source: string) {
  const split = splitFrontmatter(source);
  const slides = splitSlides(split ? split.body : source);
  const total = slides.length;
  const sections = slides
    .map(({ layout, markdown }, index) => {
      const body = renderSlide(
        renderSequenceBlocks(decorateSlideMarkdown(markdown)),
        index > 0,
      );
      return `<section class="slide" data-layout="${layout}" data-page="${index + 1}" data-total="${total}">${body}</section>`;
    })
    .join("");
  return renderSlideDecorations(sections);
}
