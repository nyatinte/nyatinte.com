import { expect, test } from "vite-plus/test";
import { adjacentArticles } from "./adjacent-articles";

const articles = [
  { slug: "newest", title: "新しい記事" },
  { slug: "middle", title: "真ん中の記事" },
  { slug: "oldest", title: "古い記事" },
];

test("returns the newer article as previous and the older article as next", () => {
  expect(adjacentArticles(articles, "middle")).toEqual({
    previous: { slug: "newest", title: "新しい記事" },
    next: { slug: "oldest", title: "古い記事" },
  });
});

test("omits previous for the newest article", () => {
  expect(adjacentArticles(articles, "newest")).toEqual({
    previous: undefined,
    next: { slug: "middle", title: "真ん中の記事" },
  });
});

test("omits next for the oldest article", () => {
  expect(adjacentArticles(articles, "oldest")).toEqual({
    previous: { slug: "middle", title: "真ん中の記事" },
    next: undefined,
  });
});

test("returns neither neighbor for an unknown slug", () => {
  expect(adjacentArticles(articles, "unknown")).toEqual({
    previous: undefined,
    next: undefined,
  });
});

test("returns neither neighbor when there is a single article", () => {
  expect(adjacentArticles([articles[0]], "newest")).toEqual({
    previous: undefined,
    next: undefined,
  });
});
