import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectChangedPages,
  formatPreviewPagesSection,
} from "./detect-changed-pages.mjs";

const majorPages = ["/", "/favorites", "/log", "/pogo", "/slides"];

test("共有コンポーネントの変更は /log を検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/lib/components/pagination.svelte"]),
    ["/log"],
  );
});

test("pogo ライブラリの変更は /pogo のみを検出する", () => {
  assert.deepEqual(detectChangedPages(["src/lib/pogo/charge.ts"]), ["/pogo"]);
});

test("ルートレイアウトが読む共通 CSS の変更は主要ページ一式を検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/lib/styles/home-tokens.css"]),
    majorPages,
  );
});

test("記事ファイルの変更は /log とその記事を検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/content/log/bloodlang-timeline/index.md"]),
    ["/log", "/log/bloodlang-timeline"],
  );
});

test("UI に無関係なファイルだけでは空配列を返す", () => {
  assert.deepEqual(
    detectChangedPages([
      "src/lib/server/mcp/access.ts",
      "src/lib/log/pagination.test.ts",
      "docs/adr/0001-ogp-image-generation.md",
      ".github/workflows/preview.yml",
    ]),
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
