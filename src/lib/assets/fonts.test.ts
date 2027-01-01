import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { displayedText, fontSubsetHash } from "../../../scripts/font-subset";

test("フォントのサブセットが最新の文字セットと一致する", () => {
  expect(
    readFileSync("src/lib/assets/fonts/subset.sha256", "utf8").trim(),
    "pnpm fonts:subset を実行して再生成する",
  ).toBe(fontSubsetHash());
});

test("コードのコメントはフォントの文字に含めない", () => {
  const source = [
    "// 行",
    "  /* 複",
    "   数 */",
    "  <!-- 印 -->",
    'const glob = "./*/a.md"; // 末尾',
    'const text = "https://example.com/文字";',
  ].join("\n");

  const text = displayedText("src/lib/a.svelte", source);

  expect(text).not.toMatch(/[行複数印]/u);
  expect(text).toContain("文字");
});

test("スライドは一覧に出る frontmatter の文字だけを含める", () => {
  const source = "---\ntitle: 題名\n---\n\n本文\n\n---\n\n続き\n";

  const text = displayedText("src/content/slides/a/index.md", source);

  expect(text).toContain("題名");
  expect(text).not.toMatch(/本文|続き/u);
});

test("記事の本文はすべて含める", () => {
  const source = "---\ntitle: 題名\n---\n\n// 本文\n";

  expect(displayedText("src/content/log/a/index.md", source)).toBe(source);
});
