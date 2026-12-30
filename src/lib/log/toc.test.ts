import { describe, expect, it } from "vite-plus/test";
import { extractHeadings, slugifyHeading } from "./toc";

describe("見出しの目次", () => {
  it("日本語のタイトルと句読点に対して安定した URL 安全なスラッグを作る", () => {
    expect(slugifyHeading("置き場所：記事の作り方！")).toBe(
      "置き場所記事の作り方",
    );
    expect(slugifyHeading("   !!!   ")).toBe("section");
  });

  it("frontmatter とフェンス内のコードを無視し h2/h3 のみを抽出する", () => {
    expect(
      extractHeadings(
        "---\ntitle: Hidden\n---\n# Top\n## 概要\n#### Too deep\n\n\u0060\u0060\u0060md\n## Hidden code\n\u0060\u0060\u0060\n### 詳細",
      ),
    ).toEqual([
      { depth: 2, id: "概要", title: "概要" },
      { depth: 3, id: "詳細", title: "詳細" },
    ]);
  });

  it("セクションが繰り返されるときも含めて衝突用の接尾辞を付ける", () => {
    expect(
      extractHeadings("## !!!\n## ???\n## !!!\n## A B\n## A-B").map(
        ({ id }) => id,
      ),
    ).toEqual(["section", "section-1", "section-2", "a-b", "a-b-1"]);
  });
});
