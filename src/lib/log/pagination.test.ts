import { expect, test } from "vite-plus/test";
import {
  logPageCount,
  logPageHref,
  logPageTitle,
  paginateArticles,
  paginationItems,
  parseLogPageParam,
} from "./pagination";

test.each([
  [null, { kind: "absent" }],
  ["1", { kind: "page", page: 1 }],
  ["2", { kind: "page", page: 2 }],
  ["99", { kind: "page", page: 99 }],
])("ページパラメータ %s を読み取る", (value, expected) => {
  expect(parseLogPageParam(value)).toEqual(expected);
});

test.each(["", "0", "-1", "1.5", "01", "abc", " 2 "])(
  "ページパラメータ %s を拒否する",
  (value) => {
    expect(parseLogPageParam(value)).toEqual({ kind: "invalid" });
  },
);

test("記事がなくても最低 1 ページと数える", () => {
  expect(logPageCount(0)).toBe(1);
  expect(logPageCount(1)).toBe(1);
  expect(logPageCount(10)).toBe(1);
  expect(logPageCount(11)).toBe(2);
  expect(logPageCount(20)).toBe(2);
  expect(logPageCount(21)).toBe(3);
});

test("ページ境界で記事を切り出す", () => {
  const articles = Array.from({ length: 11 }, (_, index) => `article-${index}`);
  expect(paginateArticles(articles, 1, 5)).toEqual([
    "article-0",
    "article-1",
    "article-2",
    "article-3",
    "article-4",
  ]);
  expect(paginateArticles(articles, 2, 5)).toEqual([
    "article-5",
    "article-6",
    "article-7",
    "article-8",
    "article-9",
  ]);
  expect(paginateArticles(articles, 3, 5)).toEqual(["article-10"]);
  expect(paginateArticles(articles, 4, 5)).toEqual([]);
  expect(paginateArticles([], 1)).toEqual([]);
});

test("1 ページ目はクエリパラメータなしでリンクする", () => {
  expect(logPageHref(1)).toBe("/log");
  expect(logPageHref(2)).toBe("/log?page=2");
  expect(logPageHref(12)).toBe("/log?page=12");
});

test("1 から totalPages までの全ページを列挙する", () => {
  expect(paginationItems(1)).toEqual([1]);
  expect(paginationItems(2)).toEqual([1, 2]);
  expect(paginationItems(8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test("1 ページ目と以降のページのタイトルを組み立てる", () => {
  expect(logPageTitle(1)).toBe("ログ | nyatinte.com");
  expect(logPageTitle(2)).toBe("ログ（2ページ目） | nyatinte.com");
  expect(logPageTitle(12)).toBe("ログ（12ページ目） | nyatinte.com");
});
