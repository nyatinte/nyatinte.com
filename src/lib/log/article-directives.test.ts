import { expect, test } from "vite-plus/test";
import { compile } from "mdsvex/compile";
import { transformArticleDirectives } from "./article-directives";
import { headingSlug, remarkHeadingIds } from "./remark-heading-ids";
import { stripDirectiveMarkers } from "./strip-directive-markers";
import { stripSvelteBlocks } from "./strip-svelte-blocks";
import { extractPlainText } from "../server/search/extract";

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

test("transformArticleDirectives converts figure to a Svelte component and injects the import", () => {
  const result = transformArticleDirectives(
    article,
    "src/content/log/example/index.md",
  );
  expect(result).toContain(
    'import ArticleFigure from "../../../lib/components/article-figure.svelte";',
  );
  expect(result).toContain(
    '<ArticleFigure eyebrow={"BEFORE"} title={"図のタイトル"} note={"注釈です"}>',
  );
  expect(result).toContain('<div class="scene">中身</div>');
  expect(result).toContain("</ArticleFigure>");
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
    "src/content/log/example/index.svx",
  );
  expect(result).toContain("import ArticleFigure from");
  expect(result).toContain("import ArticleFlow from");
  expect(result).toContain('<ArticleFigure title={"流れ"}>');
  expect(result).toContain("<ArticleFlow>");
  expect(result).toContain('class="flow-center"');
  expect(result).toContain("<small>中央</small><strong>Cua Spaces</strong>");
  expect(result).toContain("手元の PC<br />またはクラウド VM");
  expect(result).toContain("flow-arrow");
  expect(result).toContain("</ArticleFlow>");
  expect(result).toContain("</ArticleFigure>");
});

test("transformArticleDirectives converts x-post to the official embed component", () => {
  const source = `:::x-post{href="https://x.com/nyatinte/status/1"}
ポストの本文
:::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.svx",
  );
  expect(result).toContain(
    'import XPostCard from "../../../lib/components/x-post-card.svelte";',
  );
  expect(result).toContain(
    '<XPostCard href={"https://x.com/nyatinte/status/1"}>',
  );
  expect(result).toContain("ポストの本文");
  expect(result).not.toContain("__directive_img_");
  expect(result).not.toContain(":::x-post");
});

test("transformArticleDirectives throws when x-post href is missing", () => {
  expect(() =>
    transformArticleDirectives(":::x-post\n本文\n:::\n", "post.svx"),
  ).toThrow("post.svx: :::x-post is missing href");
});

test("transformArticleDirectives throws on an unknown x-post attribute", () => {
  expect(() =>
    transformArticleDirectives(
      ':::x-post{href="https://x.com/n/1" author=nyatinte}\n本文\n:::\n',
      "post.svx",
    ),
  ).toThrow("post.svx: :::x-post has an unknown attribute: author");
});

test("transformArticleDirectives merges imports into an existing script", () => {
  const source = `<script>
  const ready = true;
</script>

:::closing
飛びつきます
:::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.svx",
  );
  expect(result).toMatch(
    /<script>\n {2}import ArticleClosing from "..\/..\/..\/lib\/components\/article-closing\.svelte";\n {2}const ready = true;\n<\/script>/u,
  );
  expect(result).toContain("<ArticleClosing>");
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

test("transformArticleDirectives keeps inline colons as text", () => {
  const source =
    "会議は 12:30 から。比率は 16:9。localhost:3000 と foo:bar を開く。";
  const { code } = compile(transformArticleDirectives(source, "post.md"), {
    filename: "post.md",
  });
  expect(code).toContain(source);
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

test("mdsvex compiles a transformed figure into the Svelte component tag", () => {
  const transformed = transformArticleDirectives(article, "example.svx");
  const compiled = compile(transformed, {
    filename: "example.svx",
    highlight: false,
  });
  expect(compiled.code).toContain("<ArticleFigure");
  expect(compiled.code).toContain("</ArticleFigure>");
  expect(compiled.code).toContain("図のタイトル");
  expect(compiled.code).toContain('class="scene"');
});

test("mdsvex compiles directive text without an extra paragraph", () => {
  const source = `:::x-post{href="https://x.com/nyatinte/status/1"}
ポストの本文
:::

:::closing
飛びつきます
:::
`;
  const compiled = compile(transformArticleDirectives(source, "example.svx"), {
    filename: "example.svx",
    highlight: false,
  });
  expect(compiled.code).toContain(
    '<XPostCard href={"https://x.com/nyatinte/status/1"}>ポストの本文</XPostCard>',
  );
  expect(compiled.code).toContain(
    "<ArticleClosing>飛びつきます</ArticleClosing>",
  );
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

test("transformArticleDirectives imports LogDate for inline component usage", () => {
  const source = `---
title: 例
---

本文は<LogDate date="2026-11-08" />です。
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.svx",
  );
  expect(result).toContain(
    'import LogDate from "../../../lib/components/log-date.svelte";',
  );
  expect(result).toContain('<LogDate date="2026-11-08" />');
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

test("transformArticleDirectives converts nested timeline, timeline-item, and x-post", () => {
  const source = `:::::timeline
::::timeline-item{date="2026-11-08"}
### 最初の発表
本文です。

:::x-post{href="https://x.com/kitlangton/status/1"}
first post
:::

- [リンク](https://example.com)
::::
:::::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.svx",
  );
  expect(result).toContain(
    'import ArticleTimeline from "../../../lib/components/article-timeline.svelte";',
  );
  expect(result).toContain(
    'import ArticleTimelineItem from "../../../lib/components/article-timeline-item.svelte";',
  );
  expect(result).toContain(
    'import XPostCard from "../../../lib/components/x-post-card.svelte";',
  );
  expect(result).toContain(
    '<ArticleTimeline>\n\n<ArticleTimelineItem date={"2026-11-08"}>\n\n### 最初の発表',
  );
  expect(result).toContain(
    '<XPostCard href={"https://x.com/kitlangton/status/1"}>',
  );
  expect(result).toContain("first post");
  expect(result).toContain("- [リンク](https://example.com)");
  expect(result).toContain("</ArticleTimelineItem>");
  expect(result).toContain("</ArticleTimeline>");
  expect(result).not.toContain(":::");
});

test("mdsvex with remarkHeadingIds keeps h3 ids and heading anchors inside timeline-item", () => {
  const source = `:::::timeline
::::timeline-item{date="2026-11-08"}
### 最初の発表
本文です。

:::x-post{href="https://x.com/kitlangton/status/1"}
first post
:::
::::
:::::
`;
  const transformed = transformArticleDirectives(source, "example.svx");
  const compiled = compile(transformed, {
    filename: "example.svx",
    heading_ids: { slug: headingSlug },
    highlight: false,
    parse_plugins: [remarkHeadingIds],
  });
  expect(compiled.code).toContain("<ArticleTimeline>");
  expect(compiled.code).toContain('<ArticleTimelineItem date={"2026-11-08"}>');
  expect(compiled.code).toContain('<h3 id="最初の発表">');
  expect(compiled.code).toContain('class="heading-anchor"');
  expect(compiled.code).toContain("<p>本文です。</p>");
  expect(compiled.code).toContain("<XPostCard");
});

test("transformArticleDirectives rejects unknown nested directives and attributes in timeline", () => {
  expect(() =>
    transformArticleDirectives(
      ":::::timeline\n::::unknown\n中身\n::::\n:::::\n",
      "post.svx",
    ),
  ).toThrow("post.svx: unknown directive :::unknown");
  expect(() =>
    transformArticleDirectives(
      ":::::timeline{variant=compact}\n:::::\n",
      "post.svx",
    ),
  ).toThrow("post.svx: :::timeline has an unknown attribute: variant");
  expect(() =>
    transformArticleDirectives(
      "::::timeline-item{label=x}\n中身\n::::\n",
      "post.svx",
    ),
  ).toThrow("post.svx: :::timeline-item has an unknown attribute: label");
  expect(() =>
    transformArticleDirectives("::::timeline-item\n中身\n::::\n", "post.svx"),
  ).toThrow("post.svx: :::timeline-item is missing date");
});

test("extractPlainText keeps timeline headings and prose without leaking directive markers", () => {
  const source = `:::::timeline
::::timeline-item{date="2026-11-08"}
### 最初の発表
本文です。

:::x-post{href="https://x.com/kitlangton/status/1"}
first post
:::
::::
:::::
`;
  const text = extractPlainText(source);
  expect(text).toContain("2026-11-08");
  expect(text).toContain("最初の発表");
  expect(text).toContain("本文です。");
  expect(text).toContain("first post");
  expect(text).not.toContain(":::");
  expect(text).not.toContain("timeline-item");
  expect(text).not.toContain("timeline");
  expect(text).not.toContain("x-post");
});
