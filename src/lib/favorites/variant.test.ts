import { expect, test } from "vite-plus/test";
import { favoriteHref, parseFavoriteVariant } from "./variant";

test("parseFavoriteVariant keeps the known variants", () => {
  expect(parseFavoriteVariant("b")).toBe("b");
  expect(parseFavoriteVariant("c")).toBe("c");
});

test("parseFavoriteVariant falls back to b", () => {
  expect(parseFavoriteVariant(null)).toBe("b");
  expect(parseFavoriteVariant("")).toBe("b");
  expect(parseFavoriteVariant("a")).toBe("b");
  expect(parseFavoriteVariant("d")).toBe("b");
  expect(parseFavoriteVariant("C")).toBe("b");
});

test("favoriteHref appends the variant only for c", () => {
  expect(favoriteHref("/favorites", "b")).toBe("/favorites");
  expect(favoriteHref("/favorites", "c")).toBe("/favorites?variant=c");
  expect(favoriteHref("/favorites/pogostuck", "b")).toBe(
    "/favorites/pogostuck",
  );
  expect(favoriteHref("/favorites/pogostuck", "c")).toBe(
    "/favorites/pogostuck?variant=c",
  );
});
