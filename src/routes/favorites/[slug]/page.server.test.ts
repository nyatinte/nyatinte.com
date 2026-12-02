import { expect, test } from "vite-plus/test";
import { getFavorite } from "../../../lib/favorites/favorites";
import { load } from "./+page.server";
import type { PageData } from "./$types";

function resultFor(slug: string, search = "") {
  return load({
    params: { slug },
    url: new URL(`https://nyatinte.com/favorites/${slug}${search}`),
  } as Parameters<typeof load>[0]) as PageData;
}

test("returns the favorite for a known slug", () => {
  const result = resultFor("pogostuck");

  expect(result.favorite).toBe(getFavorite("pogostuck"));
  expect(result.canonicalUrl).toBe("https://nyatinte.com/favorites/pogostuck");
});

test("returns the requested variant without changing the canonical URL", () => {
  const result = resultFor("pogostuck", "?variant=c");

  expect(result.variant).toBe("c");
  expect(result.canonicalUrl).toBe("https://nyatinte.com/favorites/pogostuck");
});

test("falls back to variant b for an unknown value", () => {
  expect(resultFor("pogostuck", "?variant=z").variant).toBe("b");
});

test("falls back to variant b for the removed variant a", () => {
  expect(resultFor("pogostuck", "?variant=a").variant).toBe("b");
});

test("throws a 404 for an unknown slug", () => {
  let status: number | undefined;
  try {
    resultFor("not-a-favorite");
  } catch (error) {
    status = (error as { status?: number }).status;
  }

  expect(status).toBe(404);
});
