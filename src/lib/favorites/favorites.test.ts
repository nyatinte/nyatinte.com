import { expect, test } from "vite-plus/test";
import { favorites, getFavorite } from "./favorites";

const kebabCasePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const pogostuckComment =
  "人間の成長を感じられました。今日も今日とてポゴの時間だ！";
const addedSlugs = ["jelly", "udon", "ramen", "keyboard", "penguin"];

test("favorite slugs are unique and kebab-case", () => {
  const slugs = favorites.map((favorite) => favorite.slug);
  expect(new Set(slugs).size).toBe(slugs.length);
  for (const slug of slugs) {
    expect(slug).toMatch(kebabCasePattern);
  }
});

test("favorite links are https URLs or root-relative paths", () => {
  for (const favorite of favorites) {
    for (const link of favorite.links) {
      expect(
        link.href.startsWith("https://") || link.href.startsWith("/"),
      ).toBe(true);
    }
  }
});

test("getFavorite returns a known favorite and undefined otherwise", () => {
  expect(getFavorite("pogostuck")).toBe(favorites[0]);
  expect(getFavorite("not-a-favorite")).toBeUndefined();
});

test("getFavorite finds the added favorites", () => {
  for (const slug of addedSlugs) {
    expect(getFavorite(slug)?.slug).toBe(slug);
  }
});

test("Pogostuck keeps its comment and links", () => {
  const pogostuck = getFavorite("pogostuck");
  expect(pogostuck?.comment).toBe(pogostuckComment);
  expect(
    pogostuck?.links.some((link) =>
      link.href.startsWith("https://store.steampowered.com/app/688130/"),
    ),
  ).toBe(true);
  expect(pogostuck?.links.some((link) => link.href === "/pogo")).toBe(true);
});

test("every favorite has an image with positive dimensions and alt text", () => {
  for (const favorite of favorites) {
    expect(favorite.image).toBeDefined();
    const image = favorite.image;
    if (!image) {
      continue;
    }
    expect(Number.isInteger(image.width)).toBe(true);
    expect(image.width).toBeGreaterThan(0);
    expect(Number.isInteger(image.height)).toBe(true);
    expect(image.height).toBeGreaterThan(0);
    expect(image.alt).not.toBe("");
  }
});
