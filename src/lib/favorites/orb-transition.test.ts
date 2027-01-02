import { expect, test } from "vite-plus/test";
import {
  clearOrbTransitionSlug,
  orbTransitionSlug,
  setOrbTransitionSlug,
} from "./orb-transition";

test("遷移中の好きなものスラッグをセッションに保存して消せる", () => {
  clearOrbTransitionSlug();
  expect(orbTransitionSlug()).toBeNull();
  setOrbTransitionSlug("pogostuck");
  expect(orbTransitionSlug()).toBe("pogostuck");
  clearOrbTransitionSlug();
  expect(orbTransitionSlug()).toBeNull();
});
