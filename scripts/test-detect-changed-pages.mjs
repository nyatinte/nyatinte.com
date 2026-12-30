import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectChangedPages,
  formatPreviewPagesSection,
} from "./detect-changed-pages.mjs";

const majorPages = ["/", "/favorites", "/log", "/pogo", "/slides"];
const graph = {
  "src/lib/components/pagination.svelte": ["src/routes/log/+page.svelte"],
  "src/lib/pogo/charge.ts": ["src/routes/pogo/+page.svelte"],
  "src/lib/styles/home-tokens.css": ["src/routes/+layout.svelte"],
  "src/content/log/bloodlang-timeline/index.md": ["src/lib/log/articles.ts"],
  "src/lib/log/articles.ts": [
    "src/routes/log/+page.server.ts",
    "src/routes/log/[slug]/+page.server.ts",
  ],
  "src/content/slides/pogostuck/index.md": [
    "src/routes/slides/[id]/+page.svelte",
  ],
  "src/lib/server/mcp/access.ts": ["src/routes/mcp/+server.ts"],
};

test("共有コンポーネントの変更は /log を検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/lib/components/pagination.svelte"], graph),
    ["/log"],
  );
});

test("pogo ライブラリの変更は /pogo のみを検出する", () => {
  assert.deepEqual(detectChangedPages(["src/lib/pogo/charge.ts"], graph), [
    "/pogo",
  ]);
});

test("ルートレイアウトが読む共通 CSS の変更は主要ページ一式を検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/lib/styles/home-tokens.css"], graph),
    majorPages,
  );
});

test("記事ファイルの変更は /log とその記事を検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/content/log/bloodlang-timeline/index.md"], graph),
    ["/log", "/log/bloodlang-timeline"],
  );
});

test("スライドファイルの変更は /slides とそのデッキを検出する", () => {
  assert.deepEqual(
    detectChangedPages(["src/content/slides/pogostuck/index.md"], graph),
    ["/slides", "/slides/pogostuck"],
  );
});

test("UI に無関係なファイルだけでは空配列を返す", () => {
  assert.deepEqual(
    detectChangedPages(
      [
        "src/lib/server/mcp/access.ts",
        "src/lib/log/pagination.test.ts",
        "docs/adr/0001-ogp-image-generation.md",
        ".github/workflows/preview.yml",
      ],
      graph,
    ),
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
