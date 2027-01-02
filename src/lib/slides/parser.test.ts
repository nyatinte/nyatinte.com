import { expect, test } from "vite-plus/test";
import {
  decorateSlideMarkdown,
  renderSlideDecorations,
  splitSlides,
  transformSlideMarkdown,
} from "./parser";

function decorate(markdown: string) {
  return renderSlideDecorations(decorateSlideMarkdown(markdown));
}

function renderSlides(source: string) {
  return renderSlideDecorations(transformSlideMarkdown(source));
}

test("--- 行でスライドを分割する", () => {
  const slides = splitSlides(
    ["# first", "", "---", "", "# second", "", "---", "", "# third"].join("\n"),
  );

  expect(slides.map((slide) => slide.markdown)).toEqual([
    "# first",
    "# second",
    "# third",
  ]);
});

test("コードフェンス内の --- では分割しない", () => {
  const slides = splitSlides(
    [
      "```ts",
      "const marker = '---';",
      "---",
      "const next = 1;",
      "```",
      "---",
      "~~~",
      "---",
      "~~~",
      "---",
      "# last",
    ].join("\n"),
  );

  expect(slides).toHaveLength(3);
  expect(slides[0]?.markdown).toContain("---\nconst next = 1;");
  expect(slides[1]?.markdown).toBe("~~~\n---\n~~~");
  expect(slides[2]?.markdown).toBe("# last");
});

test.each([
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
  "nextjs-mcp",
  "llm-tips",
])("layout: %s を読み取って本文から取り除く", (layout) => {
  const slides = splitSlides(`layout: ${layout}\n\n# heading`);

  expect(slides).toEqual([{ layout, markdown: "# heading" }]);
});

test("layout 行がなければ bullets になる", () => {
  const slides = splitSlides("\n# heading\n\n- item");

  expect(slides).toEqual([
    { layout: "bullets", markdown: "# heading\n\n- item" },
  ]);
});

test("知らないレイアウト名はエラーになる", () => {
  expect(() => splitSlides("layout: unknown\n\n# heading")).toThrow(
    "Unknown slide layout: unknown",
  );
});

test("バッククォートを含む行はコードフェンスを開始しない", () => {
  const slides = splitSlides("```inline```\n\n---\n\n# next");

  expect(slides).toHaveLength(2);
  expect(slides[0]?.markdown).toBe("```inline```");
  expect(slides[1]?.markdown).toBe("# next");
});

test("先頭の空行のあとに書いた layout 行も読み取る", () => {
  const slides = splitSlides("\n\nlayout: center\n# heading");

  expect(slides).toEqual([{ layout: "center", markdown: "# heading" }]);
});

test("各スライドにページ番号と総数を付ける", () => {
  const output = transformSlideMarkdown(
    "layout: title\n\n# first\n\n---\n\n# second",
  );

  expect(output).toContain('data-layout="title" data-page="1" data-total="2"');
  expect(output).toContain(
    'data-layout="bullets" data-page="2" data-total="2"',
  );
});

test(":i-name: をアイコンの SVG に置き換える", () => {
  const output = decorate("- :i-lock: 鍵");

  expect(output).toMatch(/^- <svg class="slide-icon" data-icon="lock"/u);
  expect(output).toContain("</svg> 鍵");
});

test(":i-ok: と :i-ng: は色付きの丸アイコンになる", () => {
  expect(decorate(":i-ok:")).toContain(
    'data-icon="circle-check" data-tone="ok"',
  );
  expect(decorate(":i-ng:")).toContain('data-icon="circle-x" data-tone="ng"');
});

test("==text== をハイライトにする", () => {
  expect(decorate("# ==53%==")).toBe("# <mark>53%</mark>");
});

test("コードの中の記法は変換しない", () => {
  const source = [
    "`:i-lock:` と ==a==",
    "```js",
    "const a = b == c; // :i-lock:",
    "```",
  ].join("\n");

  expect(decorate(source)).toBe(
    [
      "`:i-lock:` と <mark>a</mark>",
      "```js",
      "const a = b == c; // :i-lock:",
      "```",
    ].join("\n"),
  );
});

test("記法は Markdown の解釈を妨げない目印に置き換えてから描画する", () => {
  expect(decorateSlideMarkdown("- :i-lock: **鍵**")).toBe(
    "- \uE000lock\uE001 **鍵**",
  );
  expect(decorateSlideMarkdown("==a==")).toBe("\uE002a\uE003");
});

test("知らないアイコン名はエラーになる", () => {
  expect(() => decorateSlideMarkdown(":i-not-an-icon:")).toThrow(
    "Unknown slide icon: not-an-icon",
  );
});

test("sequence ブロックはシーケンス図の HTML になり、ラベルの記法も描画できる", () => {
  const html = transformSlideMarkdown(
    [
      "layout: sequence",
      "",
      "# 流れ",
      "",
      "```sequence",
      "きなこ -> Link: :i-lock: 作成",
      "```",
    ].join("\n"),
  );
  expect(html).toContain('<div class="sequence" style="--sequence-lanes: 2">');
  expect(renderSlideDecorations(html)).toContain('data-icon="lock"');
  expect(html).not.toContain("```");
});

test("2 枚目以降のスライドの動画は data-src に退避して遅延読み込みにする", () => {
  const html = renderSlides(
    [
      "layout: pogo",
      "",
      '<video src="/a.mp4" poster="/a.jpg" muted loop preload="metadata"></video>',
      "",
      "---",
      "",
      "layout: pogo",
      "",
      '<video src="/b.mp4" poster="/b.jpg" muted loop preload="metadata"></video>',
    ].join("\n"),
  );

  expect(html).toContain(
    '<video src="/a.mp4" poster="/a.jpg" muted loop preload="metadata">',
  );
  expect(html).toContain(
    '<video data-src="/b.mp4" data-poster="/b.jpg" muted loop preload="none">',
  );
  expect(html).not.toContain(' src="/b.mp4"');
});

test("2 枚目以降のスライドの source の src も退避する", () => {
  const html = renderSlides(
    [
      "# first",
      "",
      "---",
      "",
      '<video muted loop preload="metadata"><source src="/b.mp4" type="video/mp4" /></video>',
    ].join("\n"),
  );

  expect(html).toContain(
    '<video muted loop preload="none"><source data-src="/b.mp4" type="video/mp4" />',
  );
});

test("1 枚目のスライドの画像は即時に読み込み、2 枚目以降は遅延読み込みにする", () => {
  const html = renderSlides(
    [
      "layout: scene",
      "",
      '<img src="/a.png" alt="" />',
      "",
      "---",
      "",
      "layout: scene",
      "",
      '<img src="/b.png" alt="" />',
    ].join("\n"),
  );

  expect(html).toContain(
    '<img src="/a.png" alt="" loading="eager" fetchpriority="high" />',
  );
  expect(html).toContain(
    '<img data-src="/b.png" alt="" loading="lazy" decoding="async" />',
  );
});

test("コードブロックの中の HTML はメディアを退避しない", () => {
  const html = renderSlides(
    [
      "# first",
      "",
      "---",
      "",
      '<pre><code><video src="/b.mp4"></video></code></pre>',
      "",
      '<video src="/c.mp4"></video>',
    ].join("\n"),
  );

  expect(html).toContain(
    '<pre><code><video src="/b.mp4"></video></code></pre>',
  );
  expect(html).toContain('<video data-src="/c.mp4" preload="none"></video>');
});
