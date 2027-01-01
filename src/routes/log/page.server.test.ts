import { expect, test } from "vite-plus/test";
import { load } from "./+page.server";
import type { PageData } from "./$types";

function resultFor(path = "/log") {
  return load({
    url: new URL(path, "http://localhost"),
  } as Parameters<typeof load>[0]) as PageData;
}

test("画像がある記事はサムネイルの URL を含める", () => {
  const result = resultFor();
  const article = result.articles.find(
    (item) => item.slug === "happy-new-year-2027",
  );

  expect(article?.image).toBeTruthy();
});

test("画像がない記事はサムネイルを持たない", () => {
  const result = resultFor();
  const article = result.articles.find((item) => item.slug === "template");

  expect(article).toBeDefined();
  expect(article).not.toHaveProperty("image");
});
