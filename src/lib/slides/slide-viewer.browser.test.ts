/// <reference types="vite-plus/test/browser-playwright" />
import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import Deck from "./slide-viewer.browser.fixture.svelte";
import SlideViewer from "./SlideViewer.svelte";

function emulateReducedMotion(value: "" | "no-preference" | "reduce") {
  return cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value }],
  });
}

function video(id: string) {
  const element = document.querySelector<HTMLVideoElement>(`video#${id}`);
  if (!element) {
    throw new Error(`video#${id} が見つからない`);
  }
  return element;
}

describe("スライドの動画と prefers-reduced-motion", () => {
  let viewer: ReturnType<typeof mount>;

  async function open(preference: "no-preference" | "reduce") {
    await emulateReducedMotion(preference);
    viewer = mount(SlideViewer, {
      props: { component: Deck },
      target: document.body,
    });
  }

  beforeEach(() => {
    history.replaceState(null, "", location.pathname);
  });

  afterEach(async () => {
    await unmount(viewer);
    await emulateReducedMotion("");
  });

  test("no-preference なら表示中のスライドの動画だけを自動再生する", async () => {
    await open("no-preference");

    await expect.poll(() => video("first").paused).toBe(false);
    expect(video("first").controls).toBe(false);
    expect(video("second").paused).toBe(true);
  });

  test("reduce なら自動再生せず、操作パネルを出す", async () => {
    await open("reduce");

    await expect.poll(() => video("first").controls).toBe(true);
    expect(video("first").paused).toBe(true);
  });

  test("reduce でも表示していないスライドの動画は見えない", async () => {
    await open("reduce");

    await expect.poll(() => video("first").controls).toBe(true);
    expect(getComputedStyle(video("first")).visibility).toBe("visible");
    expect(getComputedStyle(video("second")).visibility).toBe("hidden");
  });

  test("再生中に reduce へ切り替えると止まる", async () => {
    await open("no-preference");
    await expect.poll(() => video("first").paused).toBe(false);

    await emulateReducedMotion("reduce");

    await expect.poll(() => video("first").paused).toBe(true);
  });

  test("reduce で動画をクリックしてもスライドは進まない", async () => {
    await open("reduce");
    await expect.poll(() => video("first").controls).toBe(true);

    await userEvent.click(video("first"));

    expect(getComputedStyle(video("first")).visibility).toBe("visible");
  });

  test("スライドを進めると前後のスライドの data-src を復元する", async () => {
    await open("no-preference");

    await expect.poll(() => video("second").hasAttribute("src")).toBe(true);
    expect(video("third").hasAttribute("src")).toBe(false);

    await userEvent.keyboard("{ArrowRight}");

    await expect.poll(() => video("third").hasAttribute("src")).toBe(true);
    expect(video("fourth").hasAttribute("src")).toBe(false);
    expect(getComputedStyle(video("second")).visibility).toBe("visible");
  });
});
