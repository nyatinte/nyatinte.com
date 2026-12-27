import { render } from "svelte/server";
import { expect, test } from "vite-plus/test";
import ArticleTocMobile from "./article-toc-mobile.svelte";

const headings = [
  { depth: 2 as const, id: "概要", title: "概要" },
  { depth: 3 as const, id: "詳細", title: "詳細" },
];

test("renders the collapsed pill and dialog shell before opening", () => {
  const { body } = render(ArticleTocMobile, {
    props: { headings, active: "概要" },
  });

  expect(body).toContain("mobile-toc-pill");
  expect(body).not.toContain("ページの先頭へ戻る");
  expect(body).toContain('aria-controls="article-toc-sheet"');
  expect(body).toContain('aria-expanded="false"');
  expect(body).toContain('aria-haspopup="dialog"');
  expect(body).toContain("目次");
  expect(body).toContain('id="article-toc-sheet"');
  expect(body).toContain('aria-labelledby="article-toc-sheet-title"');
  expect(body).toContain('aria-label="目次を閉じる"');
});

test("renders headings with hierarchy and current location", () => {
  const { body } = render(ArticleTocMobile, {
    props: { headings, active: "概要" },
  });

  expect(body).toMatch(
    /<a(?=[^>]*href="#概要")(?=[^>]*aria-current="location")[^>]*>概要<\/a>/u,
  );
  expect(body).toMatch(/<a(?=[^>]*href="#詳細")[^>]*>詳細<\/a>/u);
  expect(body).toMatch(
    /<a(?=[^>]*class="[^"]*level-2[^"]*")(?=[^>]*href="#概要")[^>]*>概要<\/a>/u,
  );
  expect(body).toMatch(
    /<a(?=[^>]*class="[^"]*level-3[^"]*")(?=[^>]*href="#詳細")[^>]*>詳細<\/a>/u,
  );
});
