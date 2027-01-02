/// <reference types="vite-plus/test/browser-playwright" />
/// <reference types="vite/client" />
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { cdp, userEvent } from "vite-plus/test/browser";
import clipUrl from "../../../static/slides/pogostuck/clip01.mp4";
import { initSlideViewer } from "../client/slide-viewer";
import "./layouts.css";
import "./tokens.css";
import "./viewer.css";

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

function renderViewer() {
  document.body.innerHTML = [
    '<div class="slide-viewer" data-deck-id="pogostuck">',
    '<div class="slide-stage">',
    '<section class="slide" data-layout="pogo">',
    `<div class="pg"><video id="first" loop muted src="${clipUrl}"></video></div>`,
    "</section>",
    '<section class="slide" data-layout="pogo">',
    `<div class="pg"><video id="second" data-src="${clipUrl}" loop muted preload="none"></video></div>`,
    "</section>",
    "</div>",
    '<button aria-label="フルスクリーンで表示" class="slide-fullscreen-button" type="button">全画面</button>',
    "</div>",
  ].join("");
  return initSlideViewer();
}

describe("スライドの動画と prefers-reduced-motion", () => {
  let dispose: () => void;

  async function open(preference: "no-preference" | "reduce") {
    await emulateReducedMotion(preference);
    dispose = renderViewer();
  }

  beforeEach(() => {
    history.replaceState(null, "", location.pathname);
  });

  afterEach(async () => {
    dispose();
    document.body.innerHTML = "";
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

  test("隣のスライドへ進むと退避した src を復元して再生する", async () => {
    await open("no-preference");
    await expect.poll(() => video("first").paused).toBe(false);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));

    await expect.poll(() => video("second").paused).toBe(false);
    expect(video("second").getAttribute("src")).toBe(clipUrl);
    expect(video("second").hasAttribute("data-src")).toBe(false);
    expect(video("first").paused).toBe(true);
  });
});
