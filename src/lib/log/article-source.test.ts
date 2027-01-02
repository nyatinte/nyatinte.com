import { expect, test } from "vite-plus/test";
import newYearSource from "../../content/log/happy-new-year-2027/index.md?raw";
import { loadCopyMarkdown } from "./article-source";
import { stripSvelteBlocks } from "./strip-svelte-blocks";

test("cua-computer-use の Markdown コピーは svelte ブロックを落とし frontmatter、html、本文を残す", async () => {
  const copyMarkdown = await loadCopyMarkdown("cua-computer-use");

  expect(copyMarkdown).toBeDefined();
  expect(copyMarkdown).not.toContain("<style");
  expect(copyMarkdown).not.toContain("</style>");
  expect(copyMarkdown?.startsWith("---\n")).toBe(true);
  expect(copyMarkdown).toContain("title: Cua がなぜ流行っているのか？");
  expect(copyMarkdown).toContain(
    ':::figure{eyebrow=BEFORE title="デスクトップ操作の側面しか見えてなかった Cua" note="Codex Computer Use でよくないか？"}',
  );
  expect(copyMarkdown).toContain("https://x.com/trycua");
  expect(copyMarkdown).toContain(":::flow");
  expect(copyMarkdown).toContain('<div class="before-scene"');
  expect(copyMarkdown).not.toContain("<ArticleFigure");

  expect(copyMarkdown).not.toContain("\n\n\n");
});

test("stay-light-in-ai-era の Markdown コピーは x-post と closing ディレクティブを展開せずに残す", async () => {
  const copyMarkdown = await loadCopyMarkdown("stay-light-in-ai-era");

  expect(copyMarkdown).toBeDefined();
  expect(copyMarkdown).not.toContain("<XPostCard");
  expect(copyMarkdown?.startsWith("---\n")).toBe(true);
  expect(copyMarkdown).toContain(":::x-post");
  expect(copyMarkdown).toContain("Claude Code に Code Mode 来たんだ");
  expect(copyMarkdown).toContain(":::closing");
  expect(copyMarkdown).toContain("飛びつきます");
  expect(copyMarkdown).not.toContain('<div class="closing-message">');
  expect(copyMarkdown).toContain("AI をはじめとした技術の進化が");
  expect(copyMarkdown).not.toContain("\n\n\n");
});

test("存在しない記事の Markdown は取得できない", async () => {
  expect(await loadCopyMarkdown("missing")).toBeUndefined();
});

test("Markdown のみの記事の Markdown コピーはソースを変更しない", async () => {
  expect(await loadCopyMarkdown("happy-new-year-2027")).toBe(newYearSource);
});

test("Markdown コピーは Markdown コードブロック内の style を残しトップレベルの style を落とす", () => {
  const source = [
    "---",
    "title: コードブロック内の style",
    "description: コードブロック内の style を保持する。",
    "date: 2026-01-01",
    "---",
    "",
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
    "コードブロックの外の style と script と Svelte コンポーネントは消えます。",
    "",
    "<style>",
    "  .outside-code { color: blue; }",
    "</style>",
    "",
    "<script>",
    "  const outsideCode = true;",
    "</script>",
    "",
    '<XPostCard url="https://x.com/example/status/1" />',
    "",
    "本文は残ります。",
  ].join("\n");
  const copyMarkdown = stripSvelteBlocks(source);

  expect(copyMarkdown).toContain(
    "<style>\n  .inside-code { color: red; }\n</style>",
  );
  expect(copyMarkdown).toContain(
    "    <style>\n      .inside-indented-code { color: green; }\n    </style>",
  );
  expect(copyMarkdown).not.toContain(".outside-code");
  expect(copyMarkdown).not.toContain("const outsideCode");
  expect(copyMarkdown).not.toContain("<XPostCard");
  expect(copyMarkdown).toContain("本文は残ります。");
  expect(copyMarkdown).not.toContain("\n\n\n");
});
