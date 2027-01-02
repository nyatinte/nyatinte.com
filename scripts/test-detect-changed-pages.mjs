import assert from "node:assert/strict";
import { test } from "node:test";
import { ARTICLE_DIRECTIVES } from "../src/lib/log/article-directives.ts";
import {
  detectChangedPages,
  formatPreviewPagesSection,
} from "./detect-changed-pages.mjs";

const majorPages = ["/", "/favorites", "/log", "/pogo", "/slides"];

test("ページが読むコンポーネントの変更はそのページを検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/components/pogo/PogoHud.astro"]),
    ["/pogo"],
  );
});

test("pogo ライブラリの変更は /pogo のみを検出する", async () => {
  assert.deepEqual(await detectChangedPages(["src/lib/pogo/charge.ts"]), [
    "/pogo",
  ]);
});

test("ルートレイアウトが読む共通 CSS の変更は主要ページをすべて検出する", async () => {
  const pages = await detectChangedPages(["src/lib/styles/home-tokens.css"]);
  for (const page of majorPages) {
    assert.ok(pages.includes(page), `${page} を検出する`);
  }
});

test("スライド専用レイアウトの変更は /slides を検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/layouts/SlideLayout.astro"]),
    ["/slides"],
  );
});

test("ログ一覧のページネーションの変更は /log を検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/components/log/Pagination.astro"]),
    ["/log"],
  );
});

test("ログ一覧から動的 import されるスクリプトの変更は /log を検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/lib/client/log-search-penguin.ts"]),
    ["/log"],
  );
});

test("記事のディレクティブ用コンポーネントの変更は /log を検出する", async () => {
  assert.deepEqual(
    await detectChangedPages([`src/lib/${ARTICLE_DIRECTIVES.closing.fromLib}`]),
    ["/log"],
  );
});

test("wasm の変更は /pogo を検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/lib/pogo/physics/pogo.wasm"]),
    ["/pogo"],
  );
});

test("記事ファイルの変更は /log とその記事を検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/content/log/bloodlang-timeline/index.md"]),
    ["/log", "/log/bloodlang-timeline"],
  );
});

test("スライドファイルの変更は /slides とそのデッキを検出する", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/content/slides/pogostuck/index.md"]),
    ["/slides", "/slides/pogostuck"],
  );
});

test("テストのみ・ドキュメントのみの変更では空配列を返す", async () => {
  assert.deepEqual(
    await detectChangedPages(["src/lib/pogo/charge.test.ts", "README.md"]),
    [],
  );
  assert.equal(formatPreviewPagesSection([], "https://pr-preview.dev/"), "");
});

test("formatPreviewPagesSection は末尾スラッシュ有無に関わらず正しい URL を組み立てる", () => {
  const expected = [
    "### 目視確認対象のページ",
    "",
    "以下のページに影響する変更があります。Preview で目視確認してください。",
    "",
    "- `/` — <https://pr-preview.dev/>",
    "- `/log` — <https://pr-preview.dev/log>",
  ].join("\n");
  assert.equal(
    formatPreviewPagesSection(["/", "/log"], "https://pr-preview.dev/"),
    expected,
  );
  assert.equal(
    formatPreviewPagesSection(["/", "/log"], "https://pr-preview.dev"),
    expected,
  );
});
