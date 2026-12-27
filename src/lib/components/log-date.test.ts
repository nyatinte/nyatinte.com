import { render } from "svelte/server";
import { expect, test } from "vite-plus/test";
import LogDate from "./log-date.svelte";

test("renders the date with a calendar icon", () => {
  const { body } = render(LogDate, { props: { date: "2026-12-23" } });

  expect(body).toContain('datetime="2026-12-23"');
  expect(body).toContain("2026年12月23日");
  expect(body).toContain("--date-icon");
});

test("names the view transition when a transition name is given", () => {
  const { body } = render(LogDate, {
    props: { date: "2026-12-23", transitionName: "log-date-example" },
  });

  expect(body).toMatch(/style="[^"]*view-transition-name:\s*log-date-example/u);
});

test("omits the view transition when no transition name is given", () => {
  const { body } = render(LogDate, { props: { date: "2026-12-23" } });

  expect(body).not.toContain("view-transition-name");
});

test("leaves the relative time to the client when enabled", () => {
  const { body } = render(LogDate, {
    props: { date: "2026-12-23", showRelative: true },
  });

  expect(body).not.toContain('class="relative"');
});
