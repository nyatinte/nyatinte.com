import { render } from "svelte/server";
import { expect, test } from "vite-plus/test";
import BackToTop from "./back-to-top.svelte";

test("marks the standalone button to hide on mobile when requested", () => {
  const { body } = render(BackToTop, {
    props: { hideOnMobile: true },
  });

  expect(body).toContain("hide-on-mobile");
});

test("keeps the standalone button visible on mobile by default", () => {
  const { body } = render(BackToTop, { props: {} });

  expect(body).not.toContain("hide-on-mobile");
});
