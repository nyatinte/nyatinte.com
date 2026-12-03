import { render } from "svelte/server";
import { afterEach, expect, test } from "vite-plus/test";
import { favorites } from "../../favorites/favorites";
import { setOrbTransitionSlug } from "../../favorites/orb-transition.svelte";
import FavoritesBubbles from "./favorites-bubbles.svelte";

const activeOrbPattern =
  /<span class="orb[^"]*"[^>]*style="[^"]*view-transition-name: favorite-orb-jelly[^"]*"/u;
const orbPattern = /<span class="orb[^"]*"[^>]*>/gu;
const labelPattern = /<span class="label[^"]*"[^>]*>/gu;

afterEach(() => setOrbTransitionSlug(null));

test("leaves the bubbles unnamed when no orb transition is active", () => {
  const { body } = render(FavoritesBubbles, { props: { favorites } });

  expect(body).not.toContain("view-transition-name");
});

test("names only the active bubble orb during its transition", () => {
  setOrbTransitionSlug("jelly");
  const { body } = render(FavoritesBubbles, { props: { favorites } });

  expect(body.match(/view-transition-name/gu)).toHaveLength(1);
  expect(body).toMatch(activeOrbPattern);
  for (const [span] of body.matchAll(orbPattern)) {
    if (!span.includes("favorite-orb-jelly")) {
      expect(span).not.toContain("view-transition-name");
    }
  }
  for (const [span] of body.matchAll(labelPattern)) {
    expect(span).not.toContain("view-transition-name");
  }
});
