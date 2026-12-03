import { afterEach, expect, test } from "vite-plus/test";
import { favorites } from "./favorites";
import {
  clearOrbTransitionSlug,
  orbTransitionSlug,
  setOrbTransitionSlug,
} from "./orb-transition.svelte";
import {
  articleDateTransitionName,
  articleTransitionName,
} from "../log/view-transition";
import {
  bubbleOrbTransitionName,
  favoriteOrbTransitionName,
  favoriteTransitionSlug,
} from "./view-transition";

const customIdentPattern = /^[a-z][a-z0-9-]*$/u;

afterEach(() => setOrbTransitionSlug(null));

test("finds the favorite slug for list to detail navigation", () => {
  expect(favoriteTransitionSlug("/favorites", "/favorites/jelly")).toBe(
    "jelly",
  );
  expect(favoriteTransitionSlug("/favorites/", "/favorites/jelly/")).toBe(
    "jelly",
  );
});

test("finds the favorite slug for detail to list navigation", () => {
  expect(favoriteTransitionSlug("/favorites/jelly", "/favorites")).toBe(
    "jelly",
  );
  expect(favoriteTransitionSlug("/favorites/jelly/", "/favorites/")).toBe(
    "jelly",
  );
});

test("ignores navigation outside the favorites list and detail pair", () => {
  for (const [from, to] of [
    ["/favorites", "/favorites"],
    ["/favorites/jelly", "/favorites/udon"],
    ["/", "/favorites/jelly"],
    ["/favorites/jelly", "/"],
    ["/log", "/favorites/jelly"],
    ["/favorites/jelly", "/log"],
    ["/log", "/log/x"],
    ["/favorites", "/log/x"],
    ["", ""],
    ["/favorites", "/favorites/Jelly"],
    ["/favorites", "/favorites/foo_bar"],
    ["/favorites", "/favorites/jelly/extra"],
  ]) {
    expect(favoriteTransitionSlug(from, to)).toBeNull();
  }
});

test("prefixes slugs so the view transition name is a CSS identifier", () => {
  expect(favoriteOrbTransitionName("pogostuck")).toBe("favorite-orb-pogostuck");
  for (const { slug } of favorites) {
    const name = favoriteOrbTransitionName(slug);
    expect(name).toMatch(customIdentPattern);
    expect(name).not.toBe(articleTransitionName(slug));
    expect(name).not.toBe(articleDateTransitionName(slug));
  }
});

test("names only the active bubble that is at rest", () => {
  expect(bubbleOrbTransitionName("jelly", "jelly", true)).toBe(
    "favorite-orb-jelly",
  );
  expect(bubbleOrbTransitionName("udon", "jelly", true)).toBeUndefined();
  expect(bubbleOrbTransitionName("jelly", "jelly", false)).toBeUndefined();
  expect(bubbleOrbTransitionName("jelly", null, true)).toBeUndefined();
});

test("clears the active orb slug with the token that set it", () => {
  const token = setOrbTransitionSlug("jelly");
  expect(orbTransitionSlug()).toBe("jelly");

  clearOrbTransitionSlug(token);
  expect(orbTransitionSlug()).toBeNull();
});

test("keeps a newer orb transition active when an older one finishes", () => {
  const forwardToken = setOrbTransitionSlug("jelly");
  const reverseToken = setOrbTransitionSlug("jelly");

  clearOrbTransitionSlug(forwardToken);
  expect(orbTransitionSlug()).toBe("jelly");

  clearOrbTransitionSlug(reverseToken);
  expect(orbTransitionSlug()).toBeNull();
});
