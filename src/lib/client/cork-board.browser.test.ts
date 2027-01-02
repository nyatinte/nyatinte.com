import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import {
  disposeThemeController,
  initThemeController,
} from "./theme-controller";

function lamp() {
  const element = document.querySelector<HTMLButtonElement>("button.lamp");
  if (!element) {
    throw new Error("ランプが見つからない");
  }
  return element;
}

describe("好きなもののランプ", () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    document.documentElement.dataset.homeTheme = "light";
    root = document.createElement("div");
    root.innerHTML = `
      <button
        aria-label="ランプ（ダークテーマ）"
        class="lamp"
        data-theme-toggle
        type="button"
      ></button>
    `;
    document.body.append(root);
    initThemeController();
  });

  afterEach(() => {
    disposeThemeController();
    root.remove();
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("ランプを押すとテーマが切り替わり、aria-pressed が変わる", async () => {
    await expect
      .poll(() => lamp().getAttribute("aria-pressed"), {
        message: "ライトテーマでは押されていない",
      })
      .toBe("false");

    await userEvent.click(lamp());

    await expect
      .poll(() => lamp().getAttribute("aria-pressed"), {
        message: "ダークテーマに切り替わったら押されている",
      })
      .toBe("true");
  });
});
