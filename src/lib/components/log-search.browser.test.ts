import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import LogSearch from "./log-search.svelte";
import {
  createPenguinMotion,
  formatBodyTransform,
} from "./log-search-penguin-motion";

function find<T extends Element>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`${selector} が見つからない`);
  }
  return element;
}

const pauseLabel = 'button[aria-label="ペンギンの動きをとめる"]';
const resumeLabel = 'button[aria-label="ペンギンの動きを再開する"]';
const staticTransform = formatBodyTransform(
  createPenguinMotion("idle", "natural").sampleStatic(),
);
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

    await expect
      .poll(bodyTransform, { timeout: 5000 })
      .not.toBe(staticTransform);

    await userEvent.click(find(pauseLabel));
    await expect.poll(() => document.querySelector(resumeLabel)).not.toBeNull();
    const paused = bodyTransform();
    expect(paused, "止めた瞬間の姿勢を保つ").not.toBe(staticTransform);

    await userEvent.click(find(".log-search-avatar"));
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    expect(bodyTransform(), "一時停止中は押しても動かない").toBe(paused);

    await userEvent.click(find(resumeLabel));
    await expect.poll(bodyTransform, { timeout: 5000 }).not.toBe(paused);
    expect(document.querySelector(pauseLabel)).not.toBeNull();
  });
});
