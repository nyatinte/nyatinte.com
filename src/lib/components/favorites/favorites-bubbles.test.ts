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

test("gives every bubble its own drift period and phase", () => {
  const { body } = render(FavoritesBubbles, { props: { favorites } });
  const durations = [...body.matchAll(/--bubble-duration:\s*([0-9.]+)s/gu)].map(
    ([, value]) => Number(value),
  );
  const delays = [...body.matchAll(/--bubble-delay:\s*(-?[0-9.]+)s/gu)].map(
    ([, value]) => Number(value),
  );

  expect(durations).toHaveLength(6);
  expect(delays).toHaveLength(6);
  expect(new Set(durations).size).toBe(6);
  for (const duration of durations) {
    expect(duration).toBeGreaterThanOrEqual(12);
    expect(duration).toBeLessThanOrEqual(18.5);
  }
  expect(new Set(delays).size).toBe(6);

  const phases = delays.map((delay, index) => {
    const duration = durations[index];
    const phase = (((-delay % duration) + duration) % duration) / duration;
    return Number(phase.toFixed(2));
  });
  expect(new Set(phases).size).toBe(6);
});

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
