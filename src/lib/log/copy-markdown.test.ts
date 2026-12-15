import { expect, test, vi } from "vite-plus/test";
import { getArticle } from "./articles";
import { stripSvelteBlocks } from "./strip-svelte-blocks";

const codeBlockArticle = vi.hoisted(() => {
  const body = [
    "コードブロックの例です。",
    "",
    "```html",
    "<style>",
    "  .inside-code { color: red; }",
    "</style>",
    "```",
    "",
    "インデントしたコードブロックの例です。",
    "",
    "    <style>",
    "      .inside-indented-code { color: green; }",
    "    </style>",
    "",
    "コードブロックの外の style は消えます。",
    "",
    "<style>",
    "  .outside-code { color: blue; }",
    "</style>",
  ].join("\n");
  return {
    body,
    date: "2026-01-01",
    description: "コードブロック内の style を保持する。",
    slug: "code-block-style",
    source: `---\ntitle: コードブロック内の style\ndescription: コードブロック内の style を保持する。\ndate: 2026-01-01\n---\n\n${body}`,
    title: "コードブロック内の style",
  };
});

vi.mock("./articles", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./articles")>();
  return {
    ...actual,
    getArticle: (slug: string) =>
      slug === codeBlockArticle.slug
        ? codeBlockArticle
        : actual.getArticle(slug),
  };
});

function copyMarkdown(slug: string) {
  const article = getArticle(slug);
  if (!article) {
    throw new Error(`missing article: ${slug}`);
  }
  return stripSvelteBlocks(article.source);
}

test("copy markdown for cua-computer-use drops component blocks but keeps frontmatter, html and prose", () => {
  const markdown = copyMarkdown("cua-computer-use");

  expect(markdown).not.toContain("<style");
  expect(markdown).not.toContain("</style>");
  expect(markdown.startsWith("---\n")).toBe(true);
  expect(markdown).toContain("title: Cua がなぜ流行っているのか？");
  expect(markdown).toContain(
    ':::figure{eyebrow=BEFORE title="デスクトップ操作の側面しか見えてなかった Cua" note="Codex Computer Use でよくないか？"}',
  );
  expect(markdown).toContain("https://x.com/trycua");
  expect(markdown).toContain(":::flow");
  expect(markdown).toContain('<div class="before-scene"');
  expect(markdown).not.toContain("<ArticleFigure");

  expect(markdown).not.toContain("\n\n\n");
});

test("copy markdown for stay-light-in-ai-era drops every component block but keeps html and prose", () => {
  const markdown = copyMarkdown("stay-light-in-ai-era");

  expect(markdown).not.toContain("<style");
  expect(markdown).not.toContain("</style>");
  expect(markdown).not.toContain("<script");
  expect(markdown).not.toContain("</script>");
  expect(markdown).not.toContain("<XPostCard");
  expect(markdown.startsWith("---\n")).toBe(true);
  expect(markdown).toContain(":::x-post");
  expect(markdown).toContain("Claude Code に Code Mode 来たんだ");
  expect(markdown).toContain(":::closing");
  expect(markdown).toContain("飛びつきます");
  expect(markdown).not.toContain('<div class="closing-message">');
  expect(markdown).toContain("AI をはじめとした技術の進化が");
  expect(markdown).not.toContain("\n\n\n");
});

test("copy markdown for markdown-only articles keeps the source unchanged", () => {
  const article = getArticle("template");
  expect(article).toBeDefined();
  expect(copyMarkdown("template")).toBe(article?.source);
});

test("copy markdown keeps style inside markdown code blocks and drops top-level style", () => {
  const markdown = copyMarkdown("code-block-style");

  expect(markdown).toContain(
    "<style>\n  .inside-code { color: red; }\n</style>",
  );
  expect(markdown).toContain(
    "    <style>\n      .inside-indented-code { color: green; }\n    </style>",
  );
  expect(markdown).not.toContain(".outside-code");
});
