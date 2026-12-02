import { expect, test } from "vite-plus/test";
import { load } from "./+page.server";
import type { PageData } from "./$types";

function resultFor(search: string) {
  return load({
    url: new URL(`https://nyatinte.com/favorites${search}`),
  } as Parameters<typeof load>[0]) as PageData;
}

test("returns the requested variant without changing the canonical URL", () => {
  const result = resultFor("?variant=c");

  expect(result.variant).toBe("c");
  expect(result.canonicalUrl).toBe("https://nyatinte.com/favorites");
});

test("falls back to variant a for an unknown value", () => {
  expect(resultFor("?variant=z").variant).toBe("a");
});

test("defaults to variant a without a query", () => {
  expect(resultFor("").variant).toBe("a");
});
