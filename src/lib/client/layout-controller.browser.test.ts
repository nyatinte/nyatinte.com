import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { replayBlockedClick } from "../view-transition-click";
import { initThemeController } from "./theme-controller";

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
