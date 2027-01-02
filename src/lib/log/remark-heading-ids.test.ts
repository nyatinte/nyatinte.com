import { expect, test } from "vite-plus/test";
import { renderArticleBody } from "./render-article";

function renderHeadings(markdown: string) {
  return renderArticleBody(markdown, new Map(), "example/index.md").html;
}

test("h2 と h3 の見出しテキストの右に同じ id のセクションリンクを付ける", () => {
  const html = renderHeadings("## 概要\n\n### 詳細\n");

  expect(html).toContain(
    '<h2 id="概要">概要<a href="#概要" aria-label="『概要』へのリンク" class="heading-anchor"></a></h2>',
  );
  expect(html).toContain(
    '<h3 id="詳細">詳細<a href="#詳細" aria-label="『詳細』へのリンク" class="heading-anchor"></a></h3>',
  );
});

test("重複する見出しは衝突サフィックス付きの id とリンクになる", () => {
  const html = renderHeadings("## 概要\n\n## 概要\n");

  expect(html).toContain('<h2 id="概要">');
  expect(html).toContain('<h2 id="概要-1">');
  expect(html).toContain('href="#概要"');
  expect(html).toContain('href="#概要-1"');
});

test("h1 と h4 の見出しにはセクションリンクを付けない", () => {
  const html = renderHeadings("# 見出し\n\n#### 深い見出し\n");

  expect(html).not.toContain("heading-anchor");
});
