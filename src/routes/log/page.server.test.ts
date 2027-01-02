import { expect, test } from "vite-plus/test";
import { articles } from "../../lib/log/articles";
import { load } from "./+page.server";
import type { PageData } from "./$types";

test("一覧の記事に、元の記事と同じ画像の URL を渡す", () => {
  const result = load({
    url: new URL("/log", "http://localhost"),
  } as Parameters<typeof load>[0]) as PageData;
  const images = new Map(articles.map(({ image, slug }) => [slug, image]));

  expect(result.articles.some(({ image }) => image)).toBe(true);
  for (const { image, slug } of result.articles) {
    expect(image, slug).toBe(images.get(slug));
  }
});
