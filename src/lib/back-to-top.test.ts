import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  backToTopScrollBehavior,
  backToTopThreshold,
  scrollToTop,
  shouldShowBackToTop,
} from "./back-to-top";

afterEach(() => vi.unstubAllGlobals());

describe("shouldShowBackToTop", () => {
  it("hides at the top of the page", () => {
    expect(shouldShowBackToTop(0)).toBe(false);
  });
  it("hides just above the threshold", () => {
    expect(shouldShowBackToTop(backToTopThreshold - 1)).toBe(false);
  });
  it("shows at the threshold", () => {
    expect(shouldShowBackToTop(backToTopThreshold)).toBe(true);
  });
  it("shows past the threshold", () => {
    expect(shouldShowBackToTop(backToTopThreshold + 1)).toBe(true);
  });
});

describe("backToTopScrollBehavior", () => {
  it("scrolls smoothly when motion is allowed", () => {
    expect(backToTopScrollBehavior(false)).toBe("smooth");
  });
  it("jumps instantly when reduced motion is preferred", () => {
    expect(backToTopScrollBehavior(true)).toBe("instant");
  });
});

describe("scrollToTop", () => {
  it("scrolls to the top and focuses the wordmark without scrolling", () => {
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

  it("jumps instantly when reduced motion is preferred", () => {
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
