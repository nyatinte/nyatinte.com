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

describe("View Transition 中のクリック", () => {
  let layout: ReturnType<typeof mount>;

  beforeEach(async () => {
    document.adoptedStyleSheets = [slowTransition];
    layout = mount(Layout, {
      props: {
        children: createRawSnippet(() => ({ render: () => "<main></main>" })),
      },
      target: document.body,
    });
    navigate("/log", "/log/template");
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

describe("ホームの退場", () => {
  let layout: ReturnType<typeof mount>;

  beforeEach(() => {
    layout = mount(Layout, {
      props: {
        children: createRawSnippet(() => ({ render: () => "<main></main>" })),
      },
      target: document.body,
    });
  });

  afterEach(async () => {
    await unmount(layout);
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("演出なしで遷移する", () => {
    navigate("/", "/favorites");

    expect(isTransitioning()).toBe(false);
  });
});

describe("ページを移動するときのスクロール", () => {
  let layout: ReturnType<typeof mount>;
  let spacer: HTMLDivElement;

  beforeEach(() => {
    const smooth = new CSSStyleSheet();
    smooth.replaceSync("html { scroll-behavior: smooth; }");
    document.adoptedStyleSheets = [smooth];
    layout = mount(Layout, {
      props: {
        children: createRawSnippet(() => ({ render: () => "<main></main>" })),
      },
      target: document.body,
    });
    spacer = document.createElement("div");
    spacer.style.blockSize = "5000px";
    document.body.insertBefore(spacer, null);
    window.scrollTo({ behavior: "instant", top: 2000 });
  });

  afterEach(async () => {
    await unmount(layout);
    spacer.remove();
    document.adoptedStyleSheets = [];
  });

  test("すぐに先頭へ移り、終わるとなめらかなスクロールに戻る", async () => {
    navigate("/log", "/works");
    window.scrollTo(0, 0);

    expect(window.scrollY).toBe(0);
    await expect.poll(scrollBehavior).toBe("smooth");
  });

  test("前の移動が中断しても、次の移動が終わるまで戻さない", async () => {
    const second = Promise.withResolvers<void>();
    navigate("/log", "/works", Promise.reject(new Error("中断")));
    navigate("/log", "/favorites", second.promise);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(scrollBehavior(), "次の移動中").toBe("auto");
    second.resolve();
    await expect.poll(scrollBehavior).toBe("smooth");
  });
});
