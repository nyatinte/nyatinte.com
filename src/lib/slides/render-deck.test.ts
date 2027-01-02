import { describe, expect, test } from "vite-plus/test";
import { renderDeck } from "./render-deck";

const deck = [
  "---",
  "title: テスト",
  "description: テスト用のデッキ",
  "date: 2026-01-01",
  "---",
  "",
  "layout: pogo",
  "",
  '<div class="pg"><video id="first" src="/a.mp4" poster="/a.jpg" preload="metadata"></video><img id="first-image" src="/a.webp" alt="a" /></div>',
  "",
  "---",
  "",
  "layout: pogo",
  "",
  '<div class="pg"><video id="second" src="/b.mp4" poster="/b.jpg" preload="metadata"></video><img id="second-image" src="/b.webp" alt="b" /></div>',
].join("\n");

describe("renderDeck", () => {
  test("2 枚目以降の動画は src と poster を data 属性に退避し preload を none にする", () => {
    const html = renderDeck(deck);

    expect(html).toContain(
      '<video id="second" preload="none" data-src="/b.mp4" data-poster="/b.jpg"></video>',
    );
    expect(html).not.toContain(' src="/b.mp4"');
    expect(html).not.toContain(' poster="/b.jpg"');
  });

  test("1 枚目の動画は src と poster をそのまま保つ", () => {
    const html = renderDeck(deck);

    expect(html).toContain(
      '<video id="first" src="/a.mp4" poster="/a.jpg" preload="metadata"></video>',
    );
  });

  test("1 枚目の画像は eager で優先し、2 枚目以降の画像は data-src に退避して遅延読み込みにする", () => {
    const html = renderDeck(deck);

    expect(html).toContain(
      '<img id="first-image" src="/a.webp" alt="a" loading="eager" fetchpriority="high">',
    );
    expect(html).toContain(
      '<img id="second-image" alt="b" data-src="/b.webp" loading="lazy" decoding="async">',
    );
    expect(html).not.toContain(' src="/b.webp"');
  });

  test("スライドごとに data-layout とページ番号を振る", () => {
    const html = renderDeck(deck);

    expect(html).toContain(
      '<section class="slide" data-layout="pogo" data-page="1" data-total="2">',
    );
    expect(html).toContain(
      '<section class="slide" data-layout="pogo" data-page="2" data-total="2">',
    );
  });

  test("コードブロックの末尾に余分な改行を残さない", () => {
    const html = renderDeck("layout: code\n\n```html\n<p>a</p>\n```\n");

    expect(html).not.toContain("\n</code>");
  });
});
