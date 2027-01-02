/// <reference types="vite-plus/test/browser-playwright" />
import { createRawSnippet, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import { startHomeExit } from "../lib/home-exit";
import Layout from "./+layout.svelte";
import { navigate } from "./layout.browser.stub";

const homeExit = () => document.querySelector<HTMLElement>(".home-exit");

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

function homeOverlay() {
  const overlay = homeExit();
  if (!overlay) {
    throw new Error(".home-exit が見つからない");
  }
  return overlay;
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

function homeSnippet() {
  return createRawSnippet(() => ({
    render: () =>
      '<main class="home" style="padding-block-start: 12rem"><a href="/works">作ったもの</a></main>',
  }));
}

function emulateReducedMotion(value: "" | "no-preference" | "reduce") {
  return cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value }],
  });
}

describe("ホームの退場", () => {
  let layout: ReturnType<typeof mount>;
  let complete: PromiseWithResolvers<void>;

  beforeEach(() => {
    complete = Promise.withResolvers<void>();
    layout = mount(Layout, {
      props: { children: homeSnippet() },
      target: document.body,
    });
    navigate("/", "/favorites", complete.promise);
  });

  afterEach(async () => {
    complete.resolve();
    await unmount(layout);
    homeExit()?.remove();
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("遷移を待たせず、旧ホームのクローンを出す", () => {
    expect(homeOverlay().dataset.transition).toBe("out");
    expect(isTransitioning()).toBe(false);
  });

  test("クローンは支援技術と操作から外す", () => {
    const overlay = homeOverlay();
    expect(overlay.getAttribute("aria-hidden")).toBe("true");
    expect(overlay.inert).toBe(true);
    expect(getComputedStyle(overlay).pointerEvents).toBe("none");
  });

  test("クローンの下のリンクに届く", async () => {
    const link = visible('.home a[href="/works"]');
    const clicks = recordClicks(link);
    const rect = link.getBoundingClientRect();

    expect(
      document.elementFromPoint(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
      ),
    ).toBe(link);

    await userEvent.click(link);

    await expect.poll(() => clicks).toEqual([{ modified: false }]);
  });

  test("ヘッダーのリンクに届く", async () => {
    const link = visible('header a[href="/works"]');
    const clicks = recordClicks(link);

    await userEvent.click(link);

    await expect.poll(() => clicks).toEqual([{ modified: false }]);
  });

  test("修飾キーを保ったままリンクに届く", async () => {
    const link = visible('header a[href="/works"]');
    const clicks = recordClicks(link);

    await userEvent.click(link, { modifiers: ["ControlOrMeta"] });

    await expect.poll(() => clicks).toEqual([{ modified: true }]);
  });

  test("テーマを切り替えられる", async () => {
    await userEvent.click(visible("button.nav-theme"));

    await expect
      .poll(() => document.documentElement.dataset.homeTheme)
      .toMatch(/^(?:light|dark)$/u);
  });

  test("遷移が終わると外れる", async () => {
    expect(homeExit()).not.toBeNull();
    complete.resolve();
    await expect.poll(homeExit, { timeout: 2000 }).toBeNull();
  });
});

describe("startHomeExit の寿命", () => {
  let home: HTMLElement;
  let complete: PromiseWithResolvers<void>;

  beforeEach(() => {
    complete = Promise.withResolvers<void>();
    home = document.createElement("main");
    home.className = "home";
    document.body.insertBefore(home, null);
  });

  afterEach(() => {
    home.remove();
    homeExit()?.remove();
    window.scrollTo(0, 0);
  });

  test("退場の時間が経つと外れる", async () => {
    startHomeExit({ complete: Promise.resolve() }, 10);

    await expect.poll(homeExit, { timeout: 500 }).toBeNull();
  });

  test("退場の時間が経っても遷移が終わるまで残る", async () => {
    startHomeExit({ complete: complete.promise }, 10);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(homeExit()).not.toBeNull();
    complete.resolve();
    await expect.poll(homeExit, { timeout: 500 }).toBeNull();
  });

  test("キャンセルするとすぐ外れる", () => {
    const cancel = startHomeExit({ complete: complete.promise }, 10_000);

    cancel();

    expect(homeExit()).toBeNull();
  });

  test("遷移が失敗したらすぐ外れる", async () => {
    startHomeExit({ complete: Promise.reject(new Error("中断")) }, 10_000);

    await expect.poll(homeExit, { timeout: 500 }).toBeNull();
  });

  test("CSS トランジションが進行中でも退場を始める", () => {
    const child = document.createElement("div");
    child.style.cssText = "opacity: 1; transition: opacity 1000ms";
    home.insertBefore(child, null);
    void getComputedStyle(child).opacity;
    child.style.opacity = "0";
    expect(child.getAnimations().length).toBe(1);

    startHomeExit({ complete: complete.promise }, 10_000);

    expect(homeExit()).not.toBeNull();
  });

  test("スクロールしていてもビューポート全体を覆う", () => {
    home.style.blockSize = "2000px";
    window.scrollTo({ behavior: "instant", top: 500 });

    startHomeExit({ complete: complete.promise }, 10_000);

    const rect = homeOverlay().getBoundingClientRect();
    expect(rect.top).toBeLessThanOrEqual(0);
    expect(rect.bottom).toBeGreaterThanOrEqual(window.innerHeight);
  });
});

describe("ホームの退場と prefers-reduced-motion", () => {
  let layout: ReturnType<typeof mount> | undefined;

  afterEach(async () => {
    await emulateReducedMotion("");
    if (layout) {
      await unmount(layout);
    }
    homeExit()?.remove();
  });

  test("reduce では旧ホームのクローンを作らない", async () => {
    await emulateReducedMotion("reduce");
    layout = mount(Layout, {
      props: { children: homeSnippet() },
      target: document.body,
    });

    navigate("/", "/favorites", new Promise<void>(() => {}));

    expect(homeExit()).toBeNull();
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
