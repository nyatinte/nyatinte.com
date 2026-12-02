import { expect, test } from "vite-plus/test";
import { favoriteHref, parseFavoriteVariant } from "./variant";

test("parseFavoriteVariant keeps the known variants", () => {
  expect(parseFavoriteVariant("a")).toBe("a");
  expect(parseFavoriteVariant("b")).toBe("b");
  expect(parseFavoriteVariant("c")).toBe("c");
});

test("parseFavoriteVariant falls back to a", () => {
  expect(parseFavoriteVariant(null)).toBe("a");
  expect(parseFavoriteVariant("")).toBe("a");
  expect(parseFavoriteVariant("d")).toBe("a");
  expect(parseFavoriteVariant("A")).toBe("a");
});

test("favoriteHref appends the variant only when it is not a", () => {
  expect(favoriteHref("/favorites", "a")).toBe("/favorites");
  expect(favoriteHref("/favorites", "b")).toBe("/favorites?variant=b");
  expect(favoriteHref("/favorites/pogostuck", "a")).toBe(
    "/favorites/pogostuck",
  );
  expect(favoriteHref("/favorites/pogostuck", "c")).toBe(
    "/favorites/pogostuck?variant=c",
  );
});
