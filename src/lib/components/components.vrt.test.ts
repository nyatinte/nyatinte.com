import { afterEach, expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { mount, unmount } from "svelte";
import LogDate from "./log-date.svelte";
import Pagination from "./pagination.svelte";
import RssLink from "./rss-link.svelte";
import "../styles/home-tokens.css";

const cleanups: Array<() => Promise<void>> = [];

function container(): HTMLElement {
  document.documentElement.dataset.homeTheme = "light";
  document.body.style.background = "var(--home-background)";
  document.body.style.margin = "0";
  const element = document.createElement("div");
  element.style.padding = "2rem";
  document.body.replaceChildren(element);
  return element;
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
  document.body.replaceChildren();
  document.body.removeAttribute("style");
  delete document.documentElement.dataset.homeTheme;
});

test("pagination", async () => {
  const target = container();
  const component = mount(Pagination, {
    target,
    props: { currentPage: 2, totalPages: 5 },
  });
  cleanups.push(() => unmount(component));
  await document.fonts.ready;
  await expect(page).toMatchScreenshot("pagination");
});

test("log-date", async () => {
  const target = container();
  const component = mount(LogDate, { target, props: { date: "2026-12-23" } });
  cleanups.push(() => unmount(component));
  await document.fonts.ready;
  await expect(page).toMatchScreenshot("log-date");
});

test("rss-link", async () => {
  const target = container();
  const component = mount(RssLink, { target });
  cleanups.push(() => unmount(component));
  await document.fonts.ready;
  await expect(page).toMatchScreenshot("rss-link");
});
