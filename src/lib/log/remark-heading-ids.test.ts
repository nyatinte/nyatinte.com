import { compile } from "mdsvex/compile";
import { expect, test } from "vite-plus/test";
import { headingSlug, remarkHeadingIds } from "./remark-heading-ids";

function compileArticle(content: string) {
  return compile(content, {
    filename: "example.md",
    heading_ids: { slug: headingSlug },
    highlight: false,
    parse_plugins: [remarkHeadingIds],
  }).code;
}

test("h2 と h3 の見出しテキストの右に同じ id のセクションリンクを付ける", () => {
  const code = compileArticle("## 概要\n\n### 詳細\n");

  expect(code).toMatch(
    /<h2 id="概要">概要<a href="#概要" aria-label="『概要』へのリンク" class="heading-anchor"><\/a><\/h2>/u,
  );
  expect(code).toMatch(
    /<h3 id="詳細">詳細<a href="#詳細" aria-label="『詳細』へのリンク" class="heading-anchor"><\/a><\/h3>/u,
  );
});

test("重複する見出しは衝突サフィックス付きの id とリンクになる", () => {
  const code = compileArticle("## 概要\n\n## 概要\n");

  expect(code).toContain('<h2 id="概要">');
  expect(code).toContain('<h2 id="概要-1">');
  expect(code).toContain('href="#概要"');
  expect(code).toContain('href="#概要-1"');
});

test("h1 と h4 の見出しにはセクションリンクを付けない", () => {
  const code = compileArticle("# 見出し\n\n#### 深い見出し\n");

  expect(code).not.toContain("heading-anchor");
});
