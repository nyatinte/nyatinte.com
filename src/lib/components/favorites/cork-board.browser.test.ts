import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import Board from "./cork-board.browser.fixture.svelte";

function lamp() {
  const element = document.querySelector<HTMLButtonElement>("button.lamp");
  if (!element) {
    throw new Error("ランプが見つからない");
  }
  return element;
}

describe("好きなもののランプ", () => {
  let board: ReturnType<typeof mount>;

  beforeEach(() => {
    board = mount(Board, { target: document.body });
  });

  afterEach(async () => {
    await unmount(board);
    delete document.documentElement.dataset.homeTheme;
    localStorage.clear();
  });

  test("ランプを押すとテーマが切り替わり、aria-pressed が変わる", async () => {
    await expect.poll(() => lamp().getAttribute("aria-pressed")).toBe("false");

    await userEvent.click(lamp());

    await expect.poll(() => lamp().getAttribute("aria-pressed")).toBe("true");
  });

  test("ランプの名前は「ランプ」", () => {
    expect(lamp().getAttribute("aria-label")).toBe("ランプ");
  });
});
