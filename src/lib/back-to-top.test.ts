import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  backToTopThreshold,
  scrollToTop,
  shouldShowBackToTop,
} from "./back-to-top";

afterEach(() => vi.unstubAllGlobals());

describe("shouldShowBackToTop", () => {
  it("ページの先頭では表示しない", () => {
    expect(shouldShowBackToTop(0)).toBe(false);
  });
  it("しきい値の直前では表示しない", () => {
    expect(shouldShowBackToTop(backToTopThreshold - 1)).toBe(false);
  });
  it("しきい値で表示する", () => {
    expect(shouldShowBackToTop(backToTopThreshold)).toBe(true);
  });
  it("しきい値を超えると表示する", () => {
    expect(shouldShowBackToTop(backToTopThreshold + 1)).toBe(true);
  });
});

describe("scrollToTop", () => {
  it("先頭へスクロールし、スクロールせずに wordmark へフォーカスする", () => {
    const scrollTo = vi.fn();
    const focus = vi.fn();
    const querySelector = vi.fn(() => ({ focus }));
    vi.stubGlobal("window", { scrollTo });
    vi.stubGlobal("document", { querySelector });

    scrollToTop(false);

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "smooth",
      top: 0,
    });
    expect(querySelector).toHaveBeenCalledWith("header .wordmark");
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("reduced motion が指定されているときは即座に移動する", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("window", { scrollTo });
    vi.stubGlobal("document", { querySelector: () => null });

    scrollToTop(true);

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "instant",
      top: 0,
    });
  });
});
