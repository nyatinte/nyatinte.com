import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { homeThemeMessage } from "../home-theme";
import { replayBlockedClick } from "../view-transition-click";
import { initLayout } from "./layout-controller";
import { initThemeController, syncThemeDocument } from "./theme-controller";

const slowTransition = new CSSStyleSheet();
slowTransition.replaceSync(
  "::view-transition-group(*) { animation-duration: 5s !important; }",
);

const isTransitioning = () =>
  document.documentElement.matches(":active-view-transition");

function recordClicks(element: Element) {
  const clicks: Array<{ modified: boolean }> = [];
  element.addEventListener("click", (event) => {
    event.preventDefault();
    const { ctrlKey, metaKey } = event as MouseEvent;
    clicks.push({ modified: ctrlKey || metaKey });
  });
  return clicks;
}

function dispatchTransition(name: string, from: string, to: string) {
  const event = new Event(name, { cancelable: true });
  Object.assign(event, { from: new URL(from), to: new URL(to) });
  return document.dispatchEvent(event);
}

describe("レイアウトのライフサイクル", () => {
  afterEach(() => {
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("テーマとアイコンを遷移後のドキュメントへ引き継ぐ", () => {
    const next = new DOMParser().parseFromString(
      `
        <html>
          <head>
            <meta content="light" media="(prefers-color-scheme: light)" name="theme-color">
            <meta content="dark" media="(prefers-color-scheme: dark)" name="theme-color">
          </head>
          <body>
            <button data-theme-toggle type="button">
              <span
                data-theme-icon
                data-theme-icon-moon="/moon.svg"
                data-theme-icon-sun="/sun.svg"
              ></span>
            </button>
          </body>
        </html>
      `,
      "text/html",
    );

    syncThemeDocument(next, "dark");

    expect(next.documentElement.dataset.homeTheme).toBe("dark");
    expect(
      next.querySelector("[data-theme-toggle]")?.getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      next.querySelector<HTMLElement>("[data-theme-icon]")?.style.maskImage,
    ).toContain("/sun.svg");
    const metas = [...next.querySelectorAll('meta[name="theme-color"]')];
    expect(metas).toHaveLength(1);
    expect(metas[0]?.getAttribute("content")).not.toBe("");
  });

  test("初期化を繰り返してもテーマ切り替えは一度だけ動く", async () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <button data-theme-toggle type="button">
        <span
          data-theme-icon
          data-theme-icon-moon="/moon.svg"
          data-theme-icon-sun="/sun.svg"
        ></span>
      </button>
      <span data-theme-announcement></span>
    `;
    document.body.append(root);
    initThemeController();
    initThemeController();
    const toggle = root.querySelector<HTMLButtonElement>("[data-theme-toggle]");
    if (!toggle) {
      throw new Error("テーマボタンが見つからない");
    }

    await userEvent.click(toggle);

    const theme = document.documentElement.dataset.homeTheme;
    expect(theme).toMatch(/^(?:light|dark)$/u);
    expect(root.querySelector("[data-theme-announcement]")?.textContent).toBe(
      homeThemeMessage(theme === "dark" ? "dark" : "light"),
    );
    root.remove();
  });

  test("/pogo への遷移はページ全体を読み込み直す", () => {
    initLayout();
    expect(
      dispatchTransition(
        "astro:before-preparation",
        "https://nyatinte.com/works",
        "https://nyatinte.com/pogo",
      ),
    ).toBe(false);
  });

  test("/slides からの遷移もページ全体を読み込み直す", () => {
    initLayout();
    expect(
      dispatchTransition(
        "astro:before-preparation",
        "https://nyatinte.com/slides/pogostuck",
        "https://nyatinte.com/works",
      ),
    ).toBe(false);
  });

  test("/log から /works への遷移はクライアント側で切り替える", () => {
    initLayout();
    expect(
      dispatchTransition(
        "astro:before-preparation",
        "https://nyatinte.com/log",
        "https://nyatinte.com/works",
      ),
    ).toBe(true);
  });
});

describe("View Transition 中のクリック救済とテーマ切り替え", () => {
  let root: HTMLDivElement;
  let activeTransition: ViewTransition | null = null;
  let listener: ((event: MouseEvent) => void) | null = null;

  beforeEach(async () => {
    document.adoptedStyleSheets = [slowTransition];
    root = document.createElement("div");
    root.innerHTML = `
      <header data-navigation-header>
        <nav data-navigation>
          <a href="/works" style="display:inline-block;padding:12px;">作ったもの</a>
          <button
            class="nav-theme"
            data-theme-toggle
            type="button"
            style="display:inline-block;padding:12px;"
          >
            <span
              data-theme-icon
              data-theme-icon-moon="/moon.svg"
              data-theme-icon-sun="/sun.svg"
            ></span>
          </button>
        </nav>
      </header>
      <span data-theme-announcement></span>
    `;
    document.body.append(root);
    initThemeController();
    listener = (event: MouseEvent) => {
      if (activeTransition) {
        void replayBlockedClick(event, activeTransition);
      }
    };
    window.addEventListener("click", listener, true);
    activeTransition = document.startViewTransition(() => {
      root.dataset.transitioned = "true";
    });
    activeTransition.ready.catch(() => undefined);
    activeTransition.finished.catch(() => undefined);
    await expect.poll(isTransitioning).toBe(true);
  });

  afterEach(() => {
    activeTransition?.skipTransition();
    activeTransition = null;
    if (listener) {
      window.removeEventListener("click", listener, true);
      listener = null;
    }
    root.remove();
    document.adoptedStyleSheets = [];
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("リンクに届く", async () => {
    const link = root.querySelector<HTMLAnchorElement>('a[href="/works"]');
    if (!link) {
      throw new Error("リンクが見つからない");
    }
    const clicks = recordClicks(link);

    await userEvent.click(link, { force: true });

    await expect.poll(() => clicks).toEqual([{ modified: false }]);
  });

  test("修飾キーを保ったままリンクに届く", async () => {
    const link = root.querySelector<HTMLAnchorElement>('a[href="/works"]');
    if (!link) {
      throw new Error("リンクが見つからない");
    }
    const clicks = recordClicks(link);

    await userEvent.click(link, {
      force: true,
      modifiers: ["ControlOrMeta"],
    });

    await expect.poll(() => clicks).toEqual([{ modified: true }]);
  });

  test("テーマを切り替えられる", async () => {
    const toggle = root.querySelector<HTMLButtonElement>("button.nav-theme");
    if (!toggle) {
      throw new Error("テーマボタンが見つからない");
    }

    await userEvent.click(toggle, { force: true });

    await expect
      .poll(() => document.documentElement.dataset.homeTheme)
      .toMatch(/^(?:light|dark)$/u);
  });
});
