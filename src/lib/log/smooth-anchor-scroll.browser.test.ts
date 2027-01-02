import { afterEach, beforeEach, expect, test } from "vite-plus/test";
import { smoothAnchorScroll } from "./smooth-anchor-scroll";

let link: HTMLAnchorElement;
let spacer: HTMLDivElement;
let target: HTMLHeadingElement;

beforeEach(() => {
  link = document.createElement("a");
  link.href = "#smooth-target";
  link.addEventListener("click", smoothAnchorScroll);
  spacer = document.createElement("div");
  spacer.style.blockSize = "3000px";
  target = document.createElement("h2");
  target.id = "smooth-target";
  target.style.marginBlockEnd = "3000px";
  for (const element of [link, spacer, target]) {
    document.body.insertBefore(element, null);
  }
  window.scrollTo(0, 0);
});

afterEach(() => {
  for (const element of [link, spacer, target]) {
    element.remove();
  }
});

test("ページ内リンクだけなめらかに移動し、ほかのスクロールには残さない", async () => {
  link.click();

  expect(window.scrollY).toBe(0);
  await expect
    .poll(() => Math.abs(target.getBoundingClientRect().top))
    .toBeLessThan(2);
  expect(document.documentElement.style.scrollBehavior).toBe("");

  window.scrollTo(0, 0);
  expect(window.scrollY).toBe(0);
});
