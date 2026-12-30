import { expect, test } from "vite-plus/test";
import { adjacentArticles } from "./adjacent-articles";

const articles = [
  { slug: "newest", title: "新しい記事" },
  { slug: "middle", title: "真ん中の記事" },
  { slug: "oldest", title: "古い記事" },
];

test("新しい記事を previous、古い記事を next として返す", () => {
  expect(adjacentArticles(articles, "middle")).toEqual({
    previous: { slug: "newest", title: "新しい記事" },
    next: { slug: "oldest", title: "古い記事" },
  });
});

test("最新の記事では previous を省略する", () => {
  expect(adjacentArticles(articles, "newest")).toEqual({
    previous: undefined,
    next: { slug: "middle", title: "真ん中の記事" },
  });
});

test("最古の記事では next を省略する", () => {
  expect(adjacentArticles(articles, "oldest")).toEqual({
    previous: { slug: "middle", title: "真ん中の記事" },
    next: undefined,
  });
});

test("未知のスラッグでは前後の記事をどちらも返さない", () => {
  expect(adjacentArticles(articles, "unknown")).toEqual({
    previous: undefined,
    next: undefined,
  });
});

test("記事が 1 件だけのときは前後の記事をどちらも返さない", () => {
  expect(adjacentArticles([articles[0]], "newest")).toEqual({
    previous: undefined,
    next: undefined,
  });
});
