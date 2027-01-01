import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import {
  articleBodyImageIssues,
  assertArticleBodyImages,
  localArticleImagePaths,
} from "./article-images";
import { loadArticlesFromDirectory } from "./directory";

const validBody = `本文に図を置く。

![ターミナルの出力](./terminal-output.webp)
`;

test("記事ディレクトリ内の alt テキスト付き Markdown 画像を許可する", () => {
  expect(articleBodyImageIssues(validBody)).toEqual([]);
  expect(localArticleImagePaths(validBody)).toEqual(["./terminal-output.webp"]);
  expect(() => assertArticleBodyImages("example.md", validBody)).not.toThrow();
});

test("代替テキストのない Markdown 画像を拒否する", () => {
  const issues = articleBodyImageIssues("![](./terminal-output.webp)\n");
  expect(issues).toEqual([
    {
      message:
        "Markdown image needs alternative text: ![](./terminal-output.webp)",
    },
  ]);
});

test("OGP のファイル名を再利用した本文画像を拒否する", () => {
  expect(articleBodyImageIssues("![og](./og.png)\n")).toEqual([
    { message: "Article body must not reuse the OGP image: ./og.png" },
  ]);
});

test("リモートまたはサイトルートの Markdown 画像を拒否する", () => {
  const remote = articleBodyImageIssues(
    "![図](https://example.com/shot.webp)\n",
  );
  expect(remote[0]?.message).toContain(
    "Markdown image must be a file in the article directory",
  );
  const rooted = articleBodyImageIssues("![図](/images/shot.webp)\n");
  expect(rooted[0]?.message).toContain(
    "Markdown image must be a file in the article directory",
  );
});

test("フェンス内のコードの画像は無視する", () => {
  const body = `説明

\`\`\`md
![](https://example.com/shot.webp)
\`\`\`
`;
  expect(articleBodyImageIssues(body)).toEqual([]);
});

test("寸法を持つ装飾用のサイトクローム img を許可する", () => {
  const body = `<img src="/images/chick-penguin.webp" alt="" width="90" height="128" />\n`;
  expect(articleBodyImageIssues(body)).toEqual([]);
});

test("Svelte の src 式を使う img を許可する", () => {
  const body = `<img alt="投稿画像" src={photo} width="1200" height="630" />\n`;
  expect(articleBodyImageIssues(body)).toEqual([]);
});

test("alt、寸法、ローカルソースのいずれかがない img を拒否する", () => {
  expect(
    articleBodyImageIssues(
      '<img src="./shot.webp" width="800" height="400" />\n',
    ),
  ).toEqual([
    {
      message:
        'img needs an alt attribute: <img src="./shot.webp" width="800" height="400" />',
    },
  ]);
  expect(
    articleBodyImageIssues('<img alt="図" src="./shot.webp" />\n'),
  ).toEqual([
    {
      message:
        'img needs a numeric width and height: <img alt="図" src="./shot.webp" />',
    },
  ]);
  expect(
    articleBodyImageIssues(
      '<img alt="図" src="https://example.com/shot.webp" width="800" height="400" />\n',
    ),
  ).toEqual([
    {
      message:
        "img source must be a local article file, site chrome, or a Svelte expression: https://example.com/shot.webp",
    },
  ]);
});

test("本文画像ファイルが存在しないとき記事ディレクトリの検証を失敗させる", () => {
  const directory = mkdtempSync(join(tmpdir(), "log-"));
  mkdirSync(join(directory, "my-post"));
  writeFileSync(
    join(directory, "my-post", "index.md"),
    `---
title: 調べたこと
description: 分かったことを書く。
date: 2026-11-12
---

![図](./terminal-output.webp)
`,
  );
  expect(() => loadArticlesFromDirectory(directory)).toThrow(
    "image not found: ./terminal-output.webp",
  );
  writeFileSync(join(directory, "my-post", "terminal-output.webp"), "image");
  expect(loadArticlesFromDirectory(directory)[0]?.slug).toBe("my-post");
});

test("公開中のログディレクトリは本文画像のルールを満たす", () => {
  expect(() =>
    loadArticlesFromDirectory(join(process.cwd(), "src/content/log")),
  ).not.toThrow();
});
