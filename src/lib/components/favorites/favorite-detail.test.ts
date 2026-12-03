import { render } from "svelte/server";
import { expect, test } from "vite-plus/test";
import { favorites } from "../../favorites/favorites";
import FavoriteDetail from "./favorite-detail.svelte";

const pogostuck = favorites[0];

test("names the detail orb for its view transition", () => {
  const { body } = render(FavoriteDetail, { props: { favorite: pogostuck } });

  expect(body).toMatch(
    /<div class="orb[^"]*"[^>]*style="[^"]*view-transition-name: favorite-orb-pogostuck[^"]*"/u,
  );
});

test("keeps the detail heading and back link unnamed", () => {
  const { body } = render(FavoriteDetail, { props: { favorite: pogostuck } });

  for (const [element] of body.matchAll(
    /<(?:h1|p class="back[^"]*")[^>]*>/gu,
  )) {
    expect(element).not.toContain("view-transition-name");
  }
});
