import { createRawSnippet, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import Layout from "./+layout.svelte";
import { navigate } from "./layout.browser.stub";

const slowTransition = new CSSStyleSheet();
slowTransition.replaceSync(
  "::view-transition-group(*) { animation-duration: 5s !important; }",
);

const isTransitioning = () =>
  document.documentElement.matches(":active-view-transition");

const scrollBehavior = () =>
  getComputedStyle(document.documentElement).scrollBehavior;

function visible(selector: string) {
  const element = [...document.querySelectorAll(selector)].find(
    (candidate) => candidate.getBoundingClientRect().width > 0,
  );
  if (!element) {
    throw new Error(`${selector} が見つからない`);
  }
  return element;
}

function recordClicks(element: Element) {
  const clicks: Array<{ modified: boolean }> = [];
  element.addEventListener("click", (event) => {
    event.preventDefault();
    const { ctrlKey, metaKey } = event as MouseEvent;
    clicks.push({ modified: ctrlKey || metaKey });
  });
  return clicks;
}

describe("ホームの退場中のクリック", () => {
  let layout: ReturnType<typeof mount>;

  beforeEach(async () => {
    document.adoptedStyleSheets = [slowTransition];
    layout = mount(Layout, {
      props: {
        children: createRawSnippet(() => ({ render: () => "<main></main>" })),
      },
      target: document.body,
    });
    navigate("/", "/favorites");
    await expect.poll(isTransitioning).toBe(true);
  });

  afterEach(async () => {
    await unmount(layout);
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("リンクに届く", async () => {
    const link = visible('header a[href="/works"]');
    const clicks = recordClicks(link);

    await userEvent.click(link, { force: true });

    await expect.poll(() => clicks).toEqual([{ modified: false }]);
  });

  test("修飾キーを保ったままリンクに届く", async () => {
    const link = visible('header a[href="/works"]');
    const clicks = recordClicks(link);

    await userEvent.click(link, {
      force: true,
      modifiers: ["ControlOrMeta"],
    });

    await expect.poll(() => clicks).toEqual([{ modified: true }]);
  });

  test("テーマを切り替えられる", async () => {
    await userEvent.click(visible("button.nav-theme"), { force: true });

    await expect
      .poll(() => document.documentElement.dataset.homeTheme)
      .toMatch(/^(?:light|dark)$/u);
  });
});

test("ページを移動する間だけ、なめらかなスクロールを切る", async () => {
  const smooth = new CSSStyleSheet();
  smooth.replaceSync("html { scroll-behavior: smooth; }");
  document.adoptedStyleSheets = [smooth];
  const layout = mount(Layout, {
    props: {
      children: createRawSnippet(() => ({ render: () => "<main></main>" })),
    },
    target: document.body,
  });

  navigate("/log", "/works");
  expect(scrollBehavior(), "移動中").toBe("auto");
  await expect.poll(scrollBehavior, { message: "移動後" }).toBe("smooth");

  await unmount(layout);
  document.adoptedStyleSheets = [];
});
