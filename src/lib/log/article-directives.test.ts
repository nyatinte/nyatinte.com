import { expect, test } from "vite-plus/test";
import { compile } from "mdsvex/compile";
import {
  stripDirectiveMarkers,
  transformArticleDirectives,
} from "./article-directives";
import { headingSlug, remarkHeadingIds } from "./remark-heading-ids";
import { stripSvelteBlocks } from "./strip-svelte-blocks";
import { extractPlainText } from "../search/zb-extract";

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

test("transformArticleDirectives はディレクティブのないファイルを変更しない", () => {
  const source = "---\ntitle: 例\n---\n\n本文だけ。\n";
  expect(
    transformArticleDirectives(source, "src/content/log/example/index.md"),
  ).toBe(source);
});

test("transformArticleDirectives は figure を Svelte コンポーネントに変換し import を挿入する", () => {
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

test("transformArticleDirectives はフローリストとネストした figure の子要素を変換する", () => {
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

test("transformArticleDirectives は x-post を公式の埋め込みコンポーネントに変換する", () => {
  const source = `:::x-post{href="https://x.com/nyatinte/status/1"}
ポストの本文
:::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.md",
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

test("transformArticleDirectives は中身のない new-year-card を変換する", () => {
  const result = transformArticleDirectives(
    ':::new-year-card{label="年賀状"}\n:::\n',
    "src/content/log/example/index.md",
  );
  expect(result).toContain(
    'import NewYearCard from "../../../lib/components/new-year-card.svelte";',
  );
  expect(result).toContain('<NewYearCard label={"年賀状"}></NewYearCard>');
});

test("transformArticleDirectives は x-post の href がないとき例外を投げる", () => {
  expect(() =>
    transformArticleDirectives(":::x-post\n本文\n:::\n", "post.md"),
  ).toThrow("post.md: :::x-post is missing href");
});

test("transformArticleDirectives は未知の x-post 属性で例外を投げる", () => {
  expect(() =>
    transformArticleDirectives(
      ':::x-post{href="https://x.com/n/1" author=nyatinte}\n本文\n:::\n',
      "post.md",
    ),
  ).toThrow("post.md: :::x-post has an unknown attribute: author");
});

test("transformArticleDirectives は既存の script に import をマージする", () => {
  const source = `<script>
  const ready = true;
</script>

:::closing
飛びつきます
:::
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.md",
  );
  expect(result).toMatch(
    /<script>\n {2}import ArticleClosing from "..\/..\/..\/lib\/components\/article-closing\.svelte";\n {2}const ready = true;\n<\/script>/u,
  );
  expect(result).toContain("<ArticleClosing>");
  expect(result).toContain("飛びつきます");
});

test("transformArticleDirectives は未知のディレクティブ名で例外を投げる", () => {
  expect(() =>
    transformArticleDirectives(
      ":::unknown\n中身\n:::\n",
      "src/content/log/x/index.md",
    ),
  ).toThrow("src/content/log/x/index.md: unknown directive :::unknown");
});

test("transformArticleDirectives はリーフディレクティブで例外を投げる", () => {
  expect(() =>
    transformArticleDirectives("::figure{title=図}\n", "post.md"),
  ).toThrow("post.md: :::figure must be a container block");
});

test("transformArticleDirectives はインラインのコロンをテキストとして残す", () => {
  const source =
    "会議は 12:30 から。比率は 16:9。localhost:3000 と foo:bar を開く。";
  const { code } = compile(transformArticleDirectives(source, "post.md"), {
    filename: "post.md",
  });
  expect(code).toContain(source);
});

test("transformArticleDirectives は必須の figure title がないとき例外を投げる", () => {
  expect(() =>
    transformArticleDirectives(":::figure\n中身\n:::\n", "post.md"),
  ).toThrow("post.md: :::figure is missing title");
});

test("transformArticleDirectives はフェンス内の ::: をそのままにし import を挿入しない", () => {
  const source = "例です。\n\n```md\n:::figure{title=図}\n中身\n:::\n```\n";
  expect(transformArticleDirectives(source, "post.md")).toBe(source);
});

test("mdsvex は変換後の figure を Svelte コンポーネントタグにコンパイルする", () => {
  const transformed = transformArticleDirectives(article, "example.md");
  const compiled = compile(transformed, {
    filename: "example.md",
    highlight: false,
  });
  expect(compiled.code).toContain("<ArticleFigure");
  expect(compiled.code).toContain("</ArticleFigure>");
  expect(compiled.code).toContain("図のタイトル");
  expect(compiled.code).toContain('class="scene"');
});

test("mdsvex はディレクティブのテキストを余分な段落なしでコンパイルする", () => {
  const source = `:::x-post{href="https://x.com/nyatinte/status/1"}
ポストの本文
:::

:::closing
飛びつきます
:::
`;
  const compiled = compile(transformArticleDirectives(source, "example.md"), {
    filename: "example.md",
    highlight: false,
  });
  expect(compiled.code).toContain(
    '<XPostCard href={"https://x.com/nyatinte/status/1"}>ポストの本文</XPostCard>',
  );
  expect(compiled.code).toContain(
    "<ArticleClosing>飛びつきます</ArticleClosing>",
  );
});

test("stripSvelteBlocks はディレクティブのソースを残し style は除去する", () => {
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

test("stripDirectiveMarkers はフェンス行を落とし本文と表示される属性を残す", () => {
  const result = stripDirectiveMarkers(article);
  expect(result).not.toContain(":::figure");
  expect(result).not.toMatch(/^:::$/mu);
  expect(result).toContain("BEFORE");
  expect(result).toContain("図のタイトル");
  expect(result).toContain("注釈です");
  expect(result).toContain('<div class="scene">中身</div>');
  expect(result).toContain("導入の文。");
});

test("stripDirectiveMarkers はコードフェンス内の ::: を除去しない", () => {
  const source = "前\n\n```md\n:::figure{title=秘密}\n中身\n:::\n```\n\n後\n";
  const result = stripDirectiveMarkers(source);
  expect(result).toContain(":::figure{title=秘密}");
  expect(result).toContain("中身");
  expect(result).toContain("```");
});

test("transformArticleDirectives はインラインコンポーネント利用のため LogDate を import する", () => {
  const source = `---
title: 例
---

本文は<LogDate date="2026-11-08" />です。
`;
  const result = transformArticleDirectives(
    source,
    "src/content/log/example/index.md",
  );
  expect(result).toContain(
    'import LogDate from "../../../lib/components/log-date.svelte";',
  );
  expect(result).toContain('<LogDate date="2026-11-08" />');
});

test("extractPlainText はディレクティブ本文と x-post のテキストを残しマーカーを落とす", () => {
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

test("transformArticleDirectives はネストした timeline、timeline-item、x-post を変換する", () => {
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
    "src/content/log/example/index.md",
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

test("remarkHeadingIds 付きの mdsvex は timeline-item 内の h3 id と見出しアンカーを保つ", () => {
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
  const transformed = transformArticleDirectives(source, "example.md");
  const compiled = compile(transformed, {
    filename: "example.md",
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

test("transformArticleDirectives は timeline 内の未知のネストディレクティブと属性を拒否する", () => {
  expect(() =>
    transformArticleDirectives(
      ":::::timeline\n::::unknown\n中身\n::::\n:::::\n",
      "post.md",
    ),
  ).toThrow("post.md: unknown directive :::unknown");
  expect(() =>
    transformArticleDirectives(
      ":::::timeline{variant=compact}\n:::::\n",
      "post.md",
    ),
  ).toThrow("post.md: :::timeline has an unknown attribute: variant");
  expect(() =>
    transformArticleDirectives(
      "::::timeline-item{label=x}\n中身\n::::\n",
      "post.md",
    ),
  ).toThrow("post.md: :::timeline-item has an unknown attribute: label");
  expect(() =>
    transformArticleDirectives("::::timeline-item\n中身\n::::\n", "post.md"),
  ).toThrow("post.md: :::timeline-item is missing date");
});

test("extractPlainText はディレクティブのマーカーを漏らさず timeline の見出しと本文を残す", () => {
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
