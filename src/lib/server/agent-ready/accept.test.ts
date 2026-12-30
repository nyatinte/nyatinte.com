import { expect, test } from "vite-plus/test";
import { prefersMarkdown, wantsMarkdown } from "./accept";

test("text/markdown の q-value が text/html を上回るときだけ markdown を優先する", () => {
  expect(prefersMarkdown("text/markdown")).toBe(true);
  expect(prefersMarkdown("text/markdown, text/html;q=0.9")).toBe(true);
  expect(prefersMarkdown("text/html, text/markdown;q=0.1")).toBe(false);
  expect(prefersMarkdown("text/html")).toBe(false);
  expect(prefersMarkdown("*/*")).toBe(false);
});

test("wantsMarkdown は Accept リクエストヘッダを読む", () => {
  expect(
    wantsMarkdown(
      new Request("https://example.com/", {
        headers: { Accept: "text/markdown" },
      }),
    ),
  ).toBe(true);
  expect(
    wantsMarkdown(
      new Request("https://example.com/", {
        headers: { Accept: "text/html, text/markdown;q=0.1" },
      }),
    ),
  ).toBe(false);
});
