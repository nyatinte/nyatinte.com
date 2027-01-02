import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { stripDirectiveMarkers } from "./article-directives";
import { renderArticleBody } from "./render-article";
import { stripSvelteBlocks } from "./strip-svelte-blocks";
import { extractHeadings } from "./toc";
import { extractPlainText } from "../search/zb-extract";

const assets = new Map<string, string>([
  ["blood-benchmarks.webp", "/assets/blood-benchmarks.webp"],
  ["scene.webp", "/assets/scene.webp"],
]);

function render(body: string) {
  return renderArticleBody(body, assets, "example/index.md");
}

const article = `導入の文。

:::figure{eyebrow=BEFORE title="図のタイトル" note="注釈です"}
<div class="scene">中身</div>
:::

結び。
`;

test("renderArticleBody はディレクティブのない本文をそのまま HTML にする", () => {
  expect(render("本文だけ。\n").html).toBe("<p>本文だけ。</p>");
});

test("figure を figcaption と注釈付きの HTML にする", () => {
  const { html } = render(article);

  expect(html).toContain('<figure class="thought">');
  expect(html).toContain(
    '<figcaption><span class="eyebrow">BEFORE</span><strong>図のタイトル</strong></figcaption>',
  );
  expect(html).toContain('<div class="scene">中身</div>');
  expect(html).toContain('<p class="figure-note">注釈です</p>');
  expect(html).toContain("</figure>");
  expect(html).not.toContain(":::figure");
});

test("flow を中央バッジ付きの横並び HTML にする", () => {
  const source = `::::figure{title="流れ"}
:::flow
- 左 | 手元の PC<br />またはクラウド VM
- 中央 | Cua Spaces
- 右 | 自分・エージェント
:::
::::
`;
  const { html } = render(source);

  expect(html).toContain('<div class="spaces-flow">');
  expect(html).toContain(
    "<div><small>左</small><strong>手元の PC<br>またはクラウド VM</strong></div>",
  );
  expect(html).toContain(
    '<span class="flow-arrow" aria-hidden="true">→</span>',
  );
  expect(html).toContain(
    '<div class="flow-center"><small>中央</small><strong>Cua Spaces</strong></div>',
  );
  expect(html).toContain(
    "<div><small>右</small><strong>自分・エージェント</strong></div>",
  );
});

test("flow は項目数が偶数のとき中央バッジを付けない", () => {
  const { html } = render(":::flow\n- 左 | A\n- 右 | B\n:::\n");

  expect(html).not.toContain("flow-center");
});

test("flow にリストがなければ例外を投げる", () => {
  expect(() => render(":::flow\n本文\n:::\n")).toThrow(
    "example/index.md: :::flow needs a list of steps",
  );
});

test("flow の項目に区切りがなければ例外を投げる", () => {
  expect(() => render(":::flow\n- 区切りなし\n:::\n")).toThrow(
    "example/index.md: :::flow steps must be written as `label | value`",
  );
});

test("x-post を blockquote と href のリンクにする", () => {
  const { hasXPost, html } = render(
    ':::x-post{href="https://x.com/nyatinte/status/1"}\nポストの本文\n:::\n',
  );

  expect(hasXPost).toBe(true);
  expect(html).toContain('<div class="x-post"><div><blockquote>');
  expect(html).toContain("ポストの本文");
  expect(html).toContain(
    '<a href="https://x.com/nyatinte/status/1">https://x.com/nyatinte/status/1</a>',
  );
  expect(html).toContain("</blockquote></div></div>");
  expect(html).not.toContain(":::x-post");
});

test("x-post の本文は改行を畳んで 1 続きのテキストにする", () => {
  const { html } = render(
    ':::x-post{href="https://x.com/nyatinte/status/1"}\n1 行目  \n2 行目\n\n3 行目\n:::\n',
  );

  expect(html).toContain("<blockquote>1 行目 2 行目 3 行目<a href=");
  expect(html).not.toContain("<br>");
});

test("closing を吹き出しと既定のひよこ画像にする", () => {
  const { html } = render(":::closing\n飛びつきます\n:::\n");

  expect(html).toContain('<div class="closing-message">');
  expect(html).toContain(
    '<img alt="" height="128" src="/images/chick-penguin.webp" width="90">',
  );
  expect(html).toContain("<p>飛びつきます</p>");
});

test("closing はローカル画像をビルド時の URL に解決する", () => {
  const { html } = render(
    ':::closing{image="./scene.webp"}\n飛びつきます\n:::\n',
  );

  expect(html).toContain('src="/assets/scene.webp"');
});

test("new-year-card を 11 枚の edge と 9 層のシーンで描画する", () => {
  const { hasImageCopyMenu, hasNewYearCard, html } = render(
    ':::new-year-card{label="年賀状"}\n:::\n',
  );

  expect(hasNewYearCard).toBe(true);
  expect(hasImageCopyMenu).toBe(true);
  expect(html).toContain('<div class="new-year">');
  expect(html).toContain('aria-label="年賀状"');
  expect(html).toContain('role="img"');
  expect(html.match(/class="edge(?: front)?"/gu)).toHaveLength(11);
  expect(html).toContain('class="edge front" style="--z:1"');
  expect(html.match(/class="layer /gu)).toHaveLength(9);
  expect(html).toContain('<text class="greeting" x="165" y="64">HAPPY</text>');
  expect(html).toContain('popovertarget="new-year-card-image-menu"');
  expect(html).toContain('popover="auto"');
  expect(html).toContain('download="happy-new-year-2027.webp"');
  expect(html).toContain('download="happy-new-year-2027.jpg"');
  expect(html).toContain("PNG をコピー");
  expect(html).toContain("WebP を保存");
  expect(html).toContain("JPEG を保存");
});

test("new-year-card を含まない記事ではフラグを立てない", () => {
  const { hasImageCopyMenu, hasNewYearCard, hasXPost } = render("本文だけ。\n");

  expect(hasImageCopyMenu).toBe(false);
  expect(hasNewYearCard).toBe(false);
  expect(hasXPost).toBe(false);
});

test("timeline と timeline-item と x-post のネストを変換する", () => {
  const source = `:::::timeline
::::timeline-item{date="2026-11-08" dateSuffix="〜16"}
### 最初の発表
本文です。

:::x-post{href="https://x.com/kitlangton/status/1"}
first post
:::

- [リンク](https://example.com)
::::
:::::
`;
  const { html } = render(source);

  expect(html).toContain(
    '<div class="article-timeline"><ol class="timeline-list">',
  );
  expect(html).toContain('<li class="timeline-item">');
  expect(html).toContain('<div class="timeline-date">');
  expect(html).toContain('<time class="date" datetime="2026-11-08">');
  expect(html).toContain("<span>2026年11月8日</span>");
  expect(html).toContain("<span>〜16</span>");
  expect(html).toContain('<div class="timeline-content">');
  expect(html).toContain('<h3 id="最初の発表">');
  expect(html).toContain("<p>本文です。</p>");
  expect(html).toContain('<div class="x-post">');
  expect(html).toContain('<a href="https://example.com">リンク</a>');
  expect(html).toContain("</ol></div>");
  expect(html).not.toContain(":::");
});

test("本文のインライン LogDate を time 要素に置き換える", () => {
  const { html } = render('本文は<LogDate date="2026-11-08" />です。\n');

  expect(html).toContain('<time class="date" datetime="2026-11-08">');
  expect(html).toContain("<span>2026年11月8日</span>");
  expect(html).not.toContain("<LogDate");
});

test("見出しに重複しない id とアンカーリンクを付ける", () => {
  const { html } = render("## 概要\n\n### 詳細\n\n## 概要\n");

  expect(html).toContain(
    '<h2 id="概要">概要<a href="#概要" aria-label="『概要』へのリンク" class="heading-anchor"></a></h2>',
  );
  expect(html).toContain(
    '<h3 id="詳細">詳細<a href="#詳細" aria-label="『詳細』へのリンク" class="heading-anchor"></a></h3>',
  );
  expect(html).toContain('<h2 id="概要-1">');
  expect(html).toContain('href="#概要-1"');
});

test("h1 と h4 の見出しにはアンカーリンクを付けない", () => {
  const { html } = render("# 見出し\n\n#### 深い見出し\n");

  expect(html).not.toContain("heading-anchor");
});

test("本文の相対画像をビルド時の URL に解決する", () => {
  const { html } = render("![代替テキスト](./blood-benchmarks.webp)\n");

  expect(html).toContain('src="/assets/blood-benchmarks.webp"');
  expect(html).toContain('alt="代替テキスト"');
});

test("本文の style ブロックを customCss に分離し HTML には残さない", () => {
  const { customCss, html } = render(
    "本文。\n\n<style>\n  .scene { color: red; }\n</style>\n",
  );

  expect(customCss).toBe(".scene { color: red; }");
  expect(html).toBe("<p>本文。</p>");
  expect(html).not.toContain("<style");
});

test("コードフェンス内の style は本文のまま残す", () => {
  const { customCss, html } = render(
    "例です。\n\n```html\n<style>\n  .a { color: red; }\n</style>\n```\n",
  );

  expect(customCss).toBe("");
  expect(html).toContain('<pre><code class="language-html">');
  expect(html).toContain(".a { color: red; }");
});

test("未知のディレクティブ名で例外を投げる", () => {
  expect(() => render(":::unknown\n中身\n:::\n")).toThrow(
    "example/index.md: unknown directive :::unknown",
  );
});

test("リーフディレクティブで例外を投げる", () => {
  expect(() => render("::figure{title=図}\n")).toThrow(
    "example/index.md: :::figure must be a container block",
  );
});

test("必須の figure title がないとき例外を投げる", () => {
  expect(() => render(":::figure\n中身\n:::\n")).toThrow(
    "example/index.md: :::figure is missing title",
  );
});

test("x-post の href がないとき例外を投げる", () => {
  expect(() => render(":::x-post\n本文\n:::\n")).toThrow(
    "example/index.md: :::x-post is missing href",
  );
});

test("x-post の未知の属性で例外を投げる", () => {
  expect(() =>
    render(':::x-post{href="https://x.com/n/1" author=nyatinte}\n本文\n:::\n'),
  ).toThrow("example/index.md: :::x-post has an unknown attribute: author");
});

test("timeline 内の未知のネストディレクティブと属性を拒否する", () => {
  expect(() =>
    render(":::::timeline\n::::unknown\n中身\n::::\n:::::\n"),
  ).toThrow("example/index.md: unknown directive :::unknown");
  expect(() => render(":::::timeline{variant=compact}\n:::::\n")).toThrow(
    "example/index.md: :::timeline has an unknown attribute: variant",
  );
  expect(() => render("::::timeline-item{label=x}\n中身\n::::\n")).toThrow(
    "example/index.md: :::timeline-item has an unknown attribute: label",
  );
  expect(() => render("::::timeline-item\n中身\n::::\n")).toThrow(
    "example/index.md: :::timeline-item is missing date",
  );
});

test("フェンス内の ::: はそのまま残す", () => {
  const source = "例です。\n\n```md\n:::figure{title=図}\n中身\n:::\n```\n";
  const { html } = render(source);

  expect(html).toContain(":::figure{title=図}");
});

test("公開記事の見出し id は目次の id と一致する", () => {
  for (const slug of [
    "bloodlang-timeline",
    "cua-computer-use",
    "happy-new-year-2027",
    "human-reading-tokens-per-second",
    "stay-light-in-ai-era",
  ]) {
    const source = readFileSync(`src/content/log/${slug}/index.md`, "utf8");
    const body = source.replace(/^---\n[\s\S]*?\n---\n/u, "");
    const { html } = renderArticleBody(body, assets, `${slug}/index.md`);
    const rendered = [...html.matchAll(/<h[23] id="([^"]*)"/gu)].map(
      (match) => match[1],
    );

    expect(rendered, slug).toEqual(extractHeadings(body).map(({ id }) => id));
  }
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
