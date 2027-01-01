import { expect, test } from "vite-plus/test";
import { load } from "./+page.server";
import type { PageData } from "./$types";

function resultFor(slug: string) {
  return load({ params: { slug } } as Parameters<typeof load>[0]) as PageData;
}

test("記事データに本文とコピー用の Markdown を含めない", () => {
  const result = resultFor("cua-computer-use");

  expect(result.article).not.toHaveProperty("body");
  expect(result).not.toHaveProperty("copyMarkdown");
  expect(result.article.title).toBe("Cua がなぜ流行っているのか？");
});
