import calendarIcon from "@tabler/icons/outline/calendar.svg?url";
import clipboardIcon from "@tabler/icons/outline/clipboard.svg?url";
import downloadIcon from "@tabler/icons/outline/download.svg?url";
import photoIcon from "@tabler/icons/outline/photo.svg?url";
import rehypeRaw from "rehype-raw";
import rehypeStringify from "rehype-stringify";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import cardJpeg from "../assets/new-year-card.jpg?url";
import cardPng from "../assets/new-year-card.png?url";
import cardWebp from "../assets/new-year-card.webp?url";
import {
  ARTICLE_DIRECTIVES,
  type ArticleDirectiveName,
} from "./article-directives";
import { formatLogDate } from "./format-date";
import { sortArticlesNewestFirst } from "./frontmatter";
import { type HastProperties, remarkHeadingIds } from "./remark-heading-ids";

const assetLoaders = import.meta.glob<string>(
  "../../content/log/*/*.{png,jpg,jpeg,webp,gif}",
  { import: "default", query: "?url&no-inline" },
);

const assetCache = new Map<string, Promise<Map<string, string>>>();

export interface LogArticle {
  body: string;
  date: string;
  description: string;
  image?: string;
  slug: string;
  title: string;
  updated?: string;
}

export interface RenderedArticle {
  customCss: string;
  hasImageCopyMenu: boolean;
  hasNewYearCard: boolean;
  hasXPost: boolean;
  html: string;
}

const LOCAL_IMAGE = /^\.\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:png|jpe?g|webp|gif)$/u;
const LOG_DATE_TAG = /^<LogDate\s+date=(?:"([^"]*)"|'([^']*)')\s*\/>$/u;
const FENCE_START = /^ {0,3}(`{3,}|~{3,})/u;
const FENCE_END = /^ {0,3}(`+|~+)[ \t]*$/u;
const LINE_ENDING = /\r?\n$/u;
const LINE_SPLIT = /(?<=\n)/u;
const STYLE_OPEN = /^[ \t]*<style(?:\s[^>]*)?>/u;
const STYLE_CLOSE = /<\/style>[ \t]*$/u;
const LIST_MARKER = /^[ \t]*(?:[-+*]|\d+[.)])[ \t]+/u;

interface SourcePosition {
  end?: { offset?: number };
  start?: { offset?: number };
}

interface MarkdownNode {
  attributes?: Record<string, string | null | undefined> | null;
  children?: Array<MarkdownNode>;
  data?: { hName?: string; hProperties?: HastProperties };
  depth?: number;
  name?: string;
  position?: SourcePosition;
  type: string;
  url?: string;
  value?: string;
}

interface DirectiveFlags {
  hasImageCopyMenu: boolean;
  hasNewYearCard: boolean;
  hasXPost: boolean;
}

interface RenderContext {
  assets: ReadonlyMap<string, string>;
  body: string;
  filename: string;
  flags: DirectiveFlags;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function htmlNode(value: string): MarkdownNode {
  return { type: "html", value };
}

function elementNode(
  tagName: string,
  children: Array<MarkdownNode>,
  properties?: HastProperties,
): MarkdownNode {
  return {
    children,
    data: properties
      ? { hName: tagName, hProperties: properties }
      : { hName: tagName },
    type: "paragraph",
  };
}

function textNode(value: string): MarkdownNode {
  return { type: "text", value };
}

function propName(key: string) {
  return key.replaceAll(/-([a-z])/gu, (_match, letter: string) =>
    letter.toUpperCase(),
  );
}

function isArticleDirectiveName(name: string): name is ArticleDirectiveName {
  return Object.hasOwn(ARTICLE_DIRECTIVES, name);
}

function fail(filename: string, message: string): never {
  throw new Error(`${filename || "markdown"}: ${message}`);
}

function directiveAttributes(node: MarkdownNode) {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(node.attributes ?? {})) {
    if (value === null || value === undefined) {
      continue;
    }
    result.set(propName(key), String(value));
  }
  return result;
}

function validateDirective(
  name: ArticleDirectiveName,
  values: Map<string, string>,
  context: RenderContext,
) {
  const definition = ARTICLE_DIRECTIVES[name];
  for (const key of values.keys()) {
    if (!(definition.props as ReadonlyArray<string>).includes(key)) {
      fail(context.filename, `:::${name} has an unknown attribute: ${key}`);
    }
  }
  for (const key of definition.required) {
    if (!values.get(key)) {
      fail(context.filename, `:::${name} is missing ${key}`);
    }
  }
}

function assetUrl(reference: string, context: RenderContext) {
  if (!LOCAL_IMAGE.test(reference)) {
    return reference;
  }
  const resolved = context.assets.get(reference.slice(2));
  if (!resolved) {
    fail(context.filename, `image not found: ${reference}`);
  }
  return resolved;
}

function collapseInline(nodes: Array<MarkdownNode>): Array<MarkdownNode> {
  return nodes.flatMap((node) => {
    if (node.type === "break") {
      return [textNode(" ")];
    }
    if (node.type === "text") {
      return [textNode((node.value ?? "").replaceAll(/\s*\n\s*/gu, " "))];
    }
    if (node.children) {
      return [{ ...node, children: collapseInline(node.children) }];
    }
    return [node];
  });
}

function inlineChildren(children: Array<MarkdownNode> | undefined) {
  const result: Array<MarkdownNode> = [];
  for (const child of children ?? []) {
    if (child.type === "paragraph") {
      if (result.length > 0) {
        result.push(textNode(" "));
      }
      result.push(...(child.children ?? []));
      continue;
    }
    result.push(child);
  }
  return collapseInline(result);
}

function logDateHtml(date: string) {
  const label = escapeHtml(formatLogDate(date));
  return `<time class="date" datetime="${escapeHtml(date)}"><span aria-hidden="true" class="icon" style="--date-icon:url(&quot;${calendarIcon}&quot;)"></span><span>${label}</span></time>`;
}

function flowPart(value: string) {
  return escapeHtml(value.trim()).replaceAll(/&lt;br\s*\/?&gt;/giu, "<br />");
}

function listItemSource(item: MarkdownNode, context: RenderContext) {
  const start = item.position?.start?.offset;
  const end = item.position?.end?.offset;
  if (start === undefined || end === undefined) {
    fail(context.filename, ":::flow step is missing source position");
  }
  const raw = context.body.slice(start, end).replace(LINE_ENDING, "");
  return raw.replace(LIST_MARKER, "").trimEnd();
}

function flowItems(node: MarkdownNode, context: RenderContext) {
  const list = (node.children ?? []).find((child) => child.type === "list");
  const items = list?.children ?? [];
  if (items.length === 0) {
    fail(context.filename, ":::flow needs a list of steps");
  }
  return items.map((item) => {
    const source = listItemSource(item, context);
    const separator = source.indexOf("|");
    if (separator === -1) {
      fail(
        context.filename,
        ":::flow steps must be written as `label | value`",
      );
    }
    return {
      label: flowPart(source.slice(0, separator)),
      value: flowPart(source.slice(separator + 1)),
    };
  });
}

function renderFlow(node: MarkdownNode, context: RenderContext) {
  const items = flowItems(node, context);
  const center = items.length % 2 === 1 ? Math.floor(items.length / 2) : -1;
  const parts: Array<string> = [];
  items.forEach((item, index) => {
    if (index > 0) {
      parts.push('<span class="flow-arrow" aria-hidden="true">→</span>');
    }
    const className = index === center ? ' class="flow-center"' : "";
    parts.push(
      `<div${className}><small>${item.label}</small><strong>${item.value}</strong></div>`,
    );
  });
  return `<div class="spaces-flow">${parts.join("\n")}</div>`;
}

const sceneWool = (cx: number, cy: number, scale: number) =>
  `<g transform="translate(${cx} ${cy}) scale(${scale})"><path class="wool" d="M-34 14 a13 13 0 0 1 -4 -22 a14 14 0 0 1 18 -16 a16 16 0 0 1 28 -2 a14 14 0 0 1 22 14 a13 13 0 0 1 2 24 a12 12 0 0 1 -18 5 a14 14 0 0 1 -24 1 a13 13 0 0 1 -24 -4Z"></path><path class="wool-line" d="M-20 -6 a7 7 0 0 1 12 -3 M0 -12 a7 7 0 0 1 13 1 M-8 7 a7 7 0 0 1 13 0 M15 4 a6 6 0 0 1 10 -3"></path></g>`;

const sceneHorn = (cx: number, cy: number, scale: number) =>
  `<g transform="translate(${cx} ${cy}) scale(${scale})"><path class="horn" d="M-8 -13 C10 -20 24 -7 20 8 C17 21 -1 24 -7 13 C-11 4 0 -3 6 4"></path><path class="horn-line" d="M4 -20 L2 -11 M17 -14 L11 -7 M24 1 L15 2 M18 15 L12 9"></path></g>`;

const sceneFlock = [23, 46]
  .map(
    (x, index) =>
      `<g transform="translate(${x} ${index === 0 ? 297 : 294})"><path class="horn-line" d="M-4 4 V10 M4 4 V10"></path><ellipse class="wool" rx="9" ry="6"></ellipse><circle class="sheep-face" cx="9" cy="-2" r="3.5"></circle></g>`,
  )
  .join("");

const sceneSheepEars = [-1, 1]
  .map(
    (side) =>
      `<g transform="translate(-26 -11) scale(${side} 1) rotate(22)"><ellipse class="sheep-face" cx="17" rx="9" ry="4.6"></ellipse><ellipse class="sheep-ear" cx="18" cy="0.6" rx="5.6" ry="2.3"></ellipse></g>`,
  )
  .join("");

function sceneLayer(className: string, depth: number, content: string) {
  return `<svg class="layer ${className}" style="--z:${depth}" viewBox="0 0 330 488">${content}</svg>`;
}

const edgeDepths = [-19, -17, -15, -13, -11, -9, -7, -5, -3, -1, 1];

function newYearCardScene() {
  return [
    sceneLayer(
      "inside",
      -18,
      '<rect class="sky" height="488" width="330"></rect><path class="aurora" d="M0 70 C70 20 120 120 200 66 S300 40 330 74 V130 C270 92 230 130 170 142 S60 96 0 142Z"></path>',
    ),
    sceneLayer(
      "inside",
      -16,
      '<circle class="sun" cx="110" cy="164" r="46"></circle>',
    ),
    sceneLayer(
      "inside",
      -14,
      '<path class="fuji" d="M-60 312 C10 284 62 236 90 170 Q100 174 110 171 T130 170 C158 236 214 284 290 312Z"></path><path class="fuji-snow" d="M90 170 Q100 174 110 171 T130 170 C138 189 148 206 160 222 L146 216 136 230 124 214 112 234 101 215 88 229 78 216 61 222 C73 206 82 189 90 170Z"></path><image height="44" href="/images/pogo-sticker.webp" width="26" x="94" y="133"></image>',
    ),
    sceneLayer(
      "inside",
      -10,
      `<path class="sea" d="M0 292 Q90 280 180 290 T330 286 V488 H0Z"></path><path class="distant-ice" d="M0 306 L46 297 92 306 78 318 0 324Z M226 302 L274 292 330 298 V322 L262 318Z"></path>${sceneFlock}`,
    ),
    sceneLayer(
      "inside",
      -4,
      '<path class="glacier" d="M0 372 L52 352 118 360 190 346 252 358 330 342 V488 H0Z"></path><path class="ice-depth" d="M52 352 L118 360 98 396 40 388Z M190 346 L252 358 238 400 176 384Z"></path><path class="ice-facet" d="M118 360 L190 346 176 384 98 396Z M252 358 L330 342 V392 L238 400Z"></path><ellipse class="ground-shadow" cx="88" cy="422" rx="50" ry="7"></ellipse><ellipse class="ground-shadow" cx="222" cy="418" rx="78" ry="9"></ellipse>',
    ),
    sceneLayer(
      "raised",
      10,
      `<image height="215" href="/images/adult-penguin.webp" width="176" x="128" y="204"></image>${sceneWool(216, 201, 1.02)}${sceneHorn(232, 228, 0.95)}`,
    ),
    sceneLayer(
      "raised",
      20,
      `<image height="138" href="/images/chick-penguin.webp" width="97" x="38" y="286"></image><g transform="translate(92 287) rotate(-21)">${sceneWool(3, 0, 0.56)}${sceneHorn(-15, 17, 0.4)}</g>`,
    ),
    sceneLayer(
      "raised",
      32,
      `<g transform="translate(270 398)"><path class="sheep-leg" d="M-18 20 V36 M-6 22 V38 M12 22 V38 M22 18 V35"></path>${sceneWool(4, 6, 1.05)}${sceneSheepEars}<path class="sheep-face" d="M-38 -12 C-38 -26 -14 -26 -14 -12 C-14 4 -20 11 -26 11 S-38 4 -38 -12Z"></path>${sceneWool(-25, -21, 0.38)}<circle class="sheep-eye" cx="-31" cy="-6" r="1.8"></circle><circle class="sheep-eye" cx="-21" cy="-6" r="1.8"></circle></g>`,
    ),
    sceneLayer(
      "raised",
      14,
      '<text class="greeting" x="165" y="64">HAPPY</text><text class="greeting" x="165" y="107">NEW YEAR</text><text class="year" x="165" y="467">2027</text>',
    ),
  ].join("");
}

const imageCopyMenuId = "new-year-card-image-menu";
const copyButtonLabels = [
  { current: true, text: "PNG をコピー" },
  { current: false, text: "コピーしました" },
  { current: false, text: "コピーできませんでした" },
];

function copyButtonLabelsHtml() {
  return copyButtonLabels
    .map((label) => {
      const hidden = label.current ? "" : ' aria-hidden="true"';
      const className = label.current
        ? "share-action-label is-current"
        : "share-action-label";
      return `<span${hidden} class="${className}">${label.text}</span>`;
    })
    .join("");
}

function downloadLinkHtml(name: string, extension: string, url: string) {
  return `<a class="share-action" download="${name}.${extension}" href="${url}"><span aria-hidden="true" class="share-action-icon" style="mask-image:url(&quot;${downloadIcon}&quot;)"></span><span>${extension === "webp" ? "WebP" : "JPEG"} を保存</span></a>`;
}

function imageCopyMenuHtml() {
  const name = "happy-new-year-2027";
  return `<button class="share-action" popovertarget="${imageCopyMenuId}" type="button"><span aria-hidden="true" class="share-action-icon" style="mask-image:url(&quot;${photoIcon}&quot;)"></span><span>画像をコピー・保存</span></button><div class="menu" id="${imageCopyMenuId}" popover="auto"><button class="share-action" data-image-copy-png="${cardPng}" type="button"><span aria-hidden="true" class="share-action-icon" style="mask-image:url(&quot;${clipboardIcon}&quot;)"></span><span class="share-action-labels">${copyButtonLabelsHtml()}</span></button><p aria-live="polite" class="share-action-status"></p>${downloadLinkHtml(name, "webp", cardWebp)}${downloadLinkHtml(name, "jpg", cardJpeg)}</div>`;
}

function newYearCardHtml(label: string) {
  const edges = edgeDepths
    .map((depth) => {
      const className = depth === 1 ? "edge front" : "edge";
      return `<span class="${className}" style="--z:${depth}"></span>`;
    })
    .join("");
  return `<div class="new-year"><div aria-label="${escapeHtml(label)}" class="stage" role="img"><div aria-hidden="true" class="pose" style="--tilt-x:0deg;--tilt-y:0deg;--shine:50%"><div class="shadow"></div><div class="card">${edges}${newYearCardScene()}<span class="shine"></span></div></div></div><div class="actions">${imageCopyMenuHtml()}</div></div>`;
}

function expandDirective(
  node: MarkdownNode,
  context: RenderContext,
): Array<MarkdownNode> {
  const name = node.name ?? "";
  if (!isArticleDirectiveName(name)) {
    fail(context.filename, `unknown directive :::${name}`);
  }
  if (node.type !== "containerDirective") {
    fail(context.filename, `:::${name} must be a container block`);
  }
  const values = directiveAttributes(node);
  validateDirective(name, values, context);
  transformChildren(node, context);

  if (name === "flow") {
    return [htmlNode(renderFlow(node, context))];
  }

  const children = node.children ?? [];
  if (name === "figure") {
    const eyebrow = values.get("eyebrow");
    const title = values.get("title") ?? "";
    const note = values.get("note");
    return [
      elementNode(
        "figure",
        [
          elementNode("figcaption", [
            ...(eyebrow
              ? [
                  elementNode("span", [textNode(eyebrow)], {
                    className: ["eyebrow"],
                  }),
                ]
              : []),
            { children: [textNode(title)], type: "strong" },
          ]),
          ...children,
          ...(note
            ? [
                elementNode("p", [textNode(note)], {
                  className: ["figure-note"],
                }),
              ]
            : []),
        ],
        { className: ["thought"] },
      ),
    ];
  }
  if (name === "closing") {
    const image = assetUrl(
      values.get("image") ?? "/images/chick-penguin.webp",
      context,
    );
    return [
      elementNode(
        "div",
        [
          elementNode("img", [], {
            alt: "",
            height: "128",
            src: image,
            width: "90",
          }),
          elementNode("p", inlineChildren(children)),
        ],
        { className: ["closing-message"] },
      ),
    ];
  }
  if (name === "timeline") {
    return [
      elementNode(
        "div",
        [elementNode("ol", children, { className: ["timeline-list"] })],
        { className: ["article-timeline"] },
      ),
    ];
  }
  if (name === "timeline-item") {
    const suffix = values.get("dateSuffix");
    return [
      elementNode(
        "li",
        [
          elementNode(
            "div",
            [
              htmlNode(logDateHtml(values.get("date") ?? "")),
              ...(suffix ? [elementNode("span", [textNode(suffix)])] : []),
            ],
            { className: ["timeline-date"] },
          ),
          elementNode("div", children, { className: ["timeline-content"] }),
        ],
        { className: ["timeline-item"] },
      ),
    ];
  }
  if (name === "x-post") {
    context.flags.hasXPost = true;
    const href = values.get("href") ?? "";
    return [
      elementNode(
        "div",
        [
          elementNode("div", [
            elementNode("blockquote", [
              ...inlineChildren(children),
              { children: [textNode(href)], type: "link", url: href },
            ]),
          ]),
        ],
        { className: ["x-post"] },
      ),
    ];
  }
  context.flags.hasNewYearCard = true;
  context.flags.hasImageCopyMenu = true;
  return [htmlNode(newYearCardHtml(values.get("label") ?? ""))];
}

function transformChildren(node: MarkdownNode, context: RenderContext) {
  const children = node.children;
  if (!children) {
    return;
  }
  const next: Array<MarkdownNode> = [];
  for (const child of children) {
    if (child.type === "containerDirective" || child.type === "leafDirective") {
      next.push(...expandDirective(child, context));
      continue;
    }
    transformChildren(child, context);
    next.push(child);
  }
  node.children = next;
}

function replaceLogDates(node: MarkdownNode, context: RenderContext) {
  if (node.type === "html" && typeof node.value === "string") {
    const match = LOG_DATE_TAG.exec(node.value);
    if (match) {
      node.value = logDateHtml(match[1] ?? match[2] ?? "");
      return;
    }
  }
  for (const child of node.children ?? []) {
    replaceLogDates(child, context);
  }
}

function assertKnownDirectives(node: MarkdownNode, context: RenderContext) {
  if (node.type === "containerDirective" || node.type === "leafDirective") {
    const name = node.name ?? "";
    if (!isArticleDirectiveName(name)) {
      fail(context.filename, `unknown directive :::${name}`);
    }
    if (node.type !== "containerDirective") {
      fail(context.filename, `:::${name} must be a container block`);
    }
  }
  for (const child of node.children ?? []) {
    assertKnownDirectives(child, context);
  }
}

function resolveBodyImage(node: MarkdownNode, context: RenderContext) {
  if (node.type === "image" && typeof node.url === "string") {
    node.url = assetUrl(node.url, context);
  }
  for (const child of node.children ?? []) {
    resolveBodyImage(child, context);
  }
}

const CJK_STRONG_PATTERN = /\*\*([^*\n]+?)\*\*/gu;

function expandCjkStrong(node: MarkdownNode) {
  if (
    !node.children ||
    node.type === "code" ||
    node.type === "inlineCode" ||
    node.type === "html"
  ) {
    return;
  }
  const next: Array<MarkdownNode> = [];
  for (const child of node.children) {
    if (
      child.type === "text" &&
      typeof child.value === "string" &&
      child.value.includes("**")
    ) {
      let lastIndex = 0;
      let matched = false;
      for (const match of child.value.matchAll(CJK_STRONG_PATTERN)) {
        const index = match.index ?? 0;
        const inner = match[1];
        if (!inner) {
          continue;
        }
        matched = true;
        if (index > lastIndex) {
          next.push(textNode(child.value.slice(lastIndex, index)));
        }
        next.push({ children: [textNode(inner)], type: "strong" });
        lastIndex = index + match[0].length;
      }
      if (matched) {
        if (lastIndex < child.value.length) {
          next.push(textNode(child.value.slice(lastIndex)));
        }
        continue;
      }
    }
    expandCjkStrong(child);
    next.push(child);
  }
  node.children = next;
}

function remarkArticleDirectives(context: RenderContext) {
  return (tree: unknown) => {
    const root = tree as MarkdownNode;
    assertKnownDirectives(root, context);
    replaceLogDates(root, context);
    resolveBodyImage(root, context);
    transformChildren(root, context);
    expandCjkStrong(root);
  };
}

function extractCustomCss(body: string) {
  let fence: { character: string; length: number } | null = null;
  let inStyle = false;
  const kept: Array<string> = [];
  const styles: Array<string> = [];
  for (const line of body.split(LINE_SPLIT)) {
    const content = line.replace(LINE_ENDING, "");
    if (fence) {
      kept.push(line);
      const marker = content.match(FENCE_END)?.[1];
      if (marker?.[0] === fence.character && marker.length >= fence.length) {
        fence = null;
      }
      continue;
    }
    if (inStyle) {
      const close = content.search(STYLE_CLOSE);
      if (close === -1) {
        styles.push(content);
      } else {
        styles.push(content.slice(0, close));
        inStyle = false;
      }
      continue;
    }
    const fenceMarker = content.match(FENCE_START)?.[1];
    if (fenceMarker) {
      fence = { character: fenceMarker[0] ?? "", length: fenceMarker.length };
      kept.push(line);
      continue;
    }
    const open = STYLE_OPEN.exec(content);
    if (open) {
      const rest = content.slice(open[0].length);
      const close = rest.search(STYLE_CLOSE);
      if (close === -1) {
        if (rest.trim() !== "") {
          styles.push(rest);
        }
        inStyle = true;
      } else {
        styles.push(rest.slice(0, close));
      }
      continue;
    }
    kept.push(line);
  }
  return { body: kept.join(""), css: styles.join("\n").trim() };
}

export function extractArticleCss(body: string) {
  return extractCustomCss(body).css;
}

export function renderArticleBody(
  body: string,
  assets: ReadonlyMap<string, string>,
  filename = "",
): RenderedArticle {
  const { body: withoutStyles, css } = extractCustomCss(body);
  const context: RenderContext = {
    assets,
    body: withoutStyles,
    filename,
    flags: {
      hasImageCopyMenu: false,
      hasNewYearCard: false,
      hasXPost: false,
    },
  };
  const file = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    .use(remarkHeadingIds)
    .use(remarkArticleDirectives, context)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeStringify)
    .processSync(withoutStyles);
  return {
    customCss: css,
    hasImageCopyMenu: context.flags.hasImageCopyMenu,
    hasNewYearCard: context.flags.hasNewYearCard,
    hasXPost: context.flags.hasXPost,
    html: String(file),
  };
}

export function loadArticleAssets(slug: string) {
  const cached = assetCache.get(slug);
  if (cached) {
    return cached;
  }
  const prefix = `../../content/log/${slug}/`;
  const loading = (async () => {
    const entries = await Promise.all(
      Object.entries(assetLoaders)
        .filter(([path]) => path.startsWith(prefix))
        .map(
          async ([path, load]) =>
            [path.slice(prefix.length), await load()] as const,
        ),
    );
    return new Map(entries);
  })();
  assetCache.set(slug, loading);
  return loading;
}

export async function resolveArticleImageUrl(slug: string, image?: string) {
  if (!image || !LOCAL_IMAGE.test(image)) {
    return image;
  }
  const assets = await loadArticleAssets(slug);
  const resolved = assets.get(image.slice(2));
  if (!resolved) {
    throw new Error(`${slug}: image not found: ${image}`);
  }
  return resolved;
}

export async function renderArticle(slug: string, body: string) {
  const assets = await loadArticleAssets(slug);
  return renderArticleBody(body, assets, `${slug}/index.md`);
}

export async function loadLogArticles(): Promise<Array<LogArticle>> {
  const { getCollection } = await import("astro:content");
  const entries = await getCollection("log");
  // コレクションの loader が Valibot で検証して保存したデータだけが入る。
  const articles = entries.map((entry) => ({
    ...(entry.data as Omit<LogArticle, "body" | "slug">),
    body: entry.body ?? "",
    slug: entry.id,
  }));
  return sortArticlesNewestFirst(articles);
}
