import { compile } from "solid-marked/compiler";
import { expect, test } from "vite-plus/test";
import { extractPlainText } from "../search/zb-extract";
import {
  stripDirectiveMarkers,
  transformArticleDirectives,
} from "./article-directives";
import { stripSvelteBlocks } from "./strip-svelte-blocks";

const article = `---
title: 例
description: 説明
date: 2026-11-24
---

導入の文。

:::figure{eyebrow=BEFORE title="図のタイトル" note="注釈です"}
<div class="scene">中身</div>
:::

結び。
`;

test("transformArticleDirectives leaves files without directives unchanged", () => {
  const source = "---\ntitle: 例\n---\n\n本文だけ。\n";
  expect(
    transformArticleDirectives(source, "src/content/log/example/index.md"),
  ).toBe(source);
});

test("transformArticleDirectives converts figure to the article component with its attributes", () => {
  const result = transformArticleDirectives(
    article,
    "src/content/log/example/index.md",
  );
  expect(result).toContain(
    '<ArticleFigure eyebrow={"BEFORE"} title={"図のタイトル"} note={"注釈です"}',
  );
  expect(result).toContain(String.raw`<div class=\"scene\">中身</div>`);
  expect(result).toMatch(/<ArticleFigure[\s\S]*?\/>/u);
  expect(result).not.toContain(":::figure");
  expect(result.startsWith("---\ntitle: 例\n")).toBe(true);
});

test("transformArticleDirectives converts flow lists and nested figure children", () => {
  const source = `::::figure{title="流れ"}
:::flow
- 左 | 手元の PC<br />またはクラウド VM
- 中央 | Cua Spaces
- 右 | 自分・エージェント
:::
::::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.md",
  );
  expect(result).toContain('<ArticleFigure title={"流れ"}');
  expect(result).toContain(String.raw`class=\"spaces-flow\"`);
  expect(result).toContain(String.raw`class=\"flow-center\"`);
  expect(result).toContain("<small>中央</small><strong>Cua Spaces</strong>");
  expect(result).toContain("手元の PC<br />またはクラウド VM");
  expect(result).toContain("flow-arrow");
});

test("transformArticleDirectives converts x-post to the official embed component", () => {
  const source = `:::x-post{href="https://x.com/nyatinte/status/1"}
ポストの本文
:::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.md",
  );
  expect(result).toContain(
    '<XPostCard href={"https://x.com/nyatinte/status/1"}',
  );
  expect(result).toContain("ポストの本文");
  expect(result).not.toContain("__directive_img_");
  expect(result).not.toContain(":::x-post");
});

test("transformArticleDirectives throws when x-post href is missing", () => {
  expect(() =>
    transformArticleDirectives(":::x-post\n本文\n:::\n", "post.md"),
  ).toThrow("post.md: :::x-post is missing href");
});

test("transformArticleDirectives throws on an unknown x-post attribute", () => {
  expect(() =>
    transformArticleDirectives(
      ':::x-post{href="https://x.com/n/1" author=nyatinte}\n本文\n:::\n',
      "post.md",
    ),
  ).toThrow("post.md: :::x-post has an unknown attribute: author");
});

test("transformArticleDirectives converts closing into the article component", () => {
  const result = transformArticleDirectives(
    ":::closing\n飛びつきます\n:::\n",
    "src/content/log/example/index.md",
  );
  expect(result).toContain("<ArticleClosing");
  expect(result).toContain("飛びつきます");
});

test("transformArticleDirectives throws on an unknown directive name", () => {
  expect(() =>
    transformArticleDirectives(
      ":::unknown\n中身\n:::\n",
      "src/content/log/x/index.md",
    ),
  ).toThrow("src/content/log/x/index.md: unknown directive :::unknown");
});

test("transformArticleDirectives throws on a leaf directive", () => {
  expect(() =>
    transformArticleDirectives("::figure{title=図}\n", "post.md"),
  ).toThrow("post.md: :::figure must be a container block");
});

test("transformArticleDirectives throws when a required figure title is missing", () => {
  expect(() =>
    transformArticleDirectives(":::figure\n中身\n:::\n", "post.md"),
  ).toThrow("post.md: :::figure is missing title");
});

test("transformArticleDirectives leaves a fenced ::: alone and does not inject imports", () => {
  const source = "例です。\n\n```md\n:::figure{title=図}\n中身\n:::\n```\n";
  expect(transformArticleDirectives(source, "post.md")).toBe(source);
});

test("solid-marked compiles a transformed figure into the article component tag", () => {
  const transformed = transformArticleDirectives(article, "example.md");
  const { code } = compile("example.md", transformed);
  expect(code).toContain("components.ArticleFigure");
  expect(code).toContain("図のタイトル");
  expect(code).toContain(String.raw`html={"<div class=\"scene\">中身</div>`);
});

test("stripSvelteBlocks keeps directive source and still drops style", () => {
  const source = `${article}\n<style>\n  .scene { color: red; }\n</style>\n`;
  const result = stripSvelteBlocks(source);
  expect(result).toContain(
    ':::figure{eyebrow=BEFORE title="図のタイトル" note="注釈です"}',
  );
  expect(result).toContain('<div class="scene">中身</div>');
  expect(result).toContain(":::");
  expect(result).not.toContain("<style");
  expect(result).toContain("導入の文。");
});

test("stripDirectiveMarkers drops fence lines but keeps body text and visible attributes", () => {
  const result = stripDirectiveMarkers(article);
  expect(result).not.toContain(":::figure");
  expect(result).not.toMatch(/^:::$/mu);
  expect(result).toContain("BEFORE");
  expect(result).toContain("図のタイトル");
  expect(result).toContain("注釈です");
  expect(result).toContain('<div class="scene">中身</div>');
  expect(result).toContain("導入の文。");
});

test("stripDirectiveMarkers does not strip ::: inside a code fence", () => {
  const source = "前\n\n```md\n:::figure{title=秘密}\n中身\n:::\n```\n\n後\n";
  const result = stripDirectiveMarkers(source);
  expect(result).toContain(":::figure{title=秘密}");
  expect(result).toContain("中身");
  expect(result).toContain("```");
});

test("extractPlainText keeps directive body and x-post text, and drops markers", () => {
  const source = `:::x-post{href="https://x.com/n/1"}
Claude Code に Code Mode 来たんだ
:::
`;
  const text = extractPlainText(source);
  expect(text).toContain("Claude Code に Code Mode 来たんだ");
  expect(text).toContain("https://x.com/n/1");
  expect(text).not.toContain(":::");
  expect(text).not.toContain("x-post");
});
