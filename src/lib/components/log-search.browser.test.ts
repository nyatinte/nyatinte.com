import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import LogSearch from "./log-search.svelte";

function find<T extends Element>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`${selector} が見つからない`);
  }
  return element;
}

const pauseButton = () =>
  find<HTMLButtonElement>('button[aria-label="ペンギンの動きをとめる"]');
const resumeButton = () =>
  find<HTMLButtonElement>('button[aria-label="ペンギンの動きを再開する"]');
const bodyTransform = () =>
  find<SVGGElement>(".penguin-svg > g").getAttribute("transform");

describe("検索のペンギンの動き", () => {
  let component: ReturnType<typeof mount>;

  beforeEach(() => {
    component = mount(LogSearch, { target: document.body });
  });

  afterEach(async () => {
    await unmount(component);
  });

  test("一時停止すると姿勢が止まり、再開すると動き出す", async () => {
    await expect
      .poll(() => document.querySelector(".penguin-svg"), { timeout: 5000 })
      .not.toBeNull();

    const moving = bodyTransform();
    await expect.poll(bodyTransform, { timeout: 5000 }).not.toBe(moving);

    await userEvent.click(pauseButton());
    await expect
      .poll(() => resumeButton().getAttribute("aria-label"))
      .toBe("ペンギンの動きを再開する");
    const paused = bodyTransform();
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(bodyTransform(), "一時停止中は姿勢が変わらない").toBe(paused);

    await userEvent.click(resumeButton());
    await expect.poll(bodyTransform, { timeout: 5000 }).not.toBe(paused);
  });
});
