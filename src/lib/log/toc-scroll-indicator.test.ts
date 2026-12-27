import { describe, expect, it } from "vite-plus/test";
import { getTocScrollIndicator } from "./toc-scroll-indicator";

describe("getTocScrollIndicator", () => {
  it("hides the cue when the list does not overflow", () => {
    expect(
      getTocScrollIndicator({
        scrollTop: 0,
        clientHeight: 500,
        scrollHeight: 500,
      }),
    ).toEqual({
      overflow: false,
      heightRatio: 1,
      topRatio: 0,
      canScrollDown: false,
    });
  });

  it("computes the thumb at the top of an overflowing list", () => {
    expect(
      getTocScrollIndicator({
        scrollTop: 0,
        clientHeight: 500,
        scrollHeight: 1000,
      }),
    ).toEqual({
      overflow: true,
      heightRatio: 0.5,
      topRatio: 0,
      canScrollDown: true,
    });
  });

  it("centers the thumb proportionally in the middle of the list", () => {
    expect(
      getTocScrollIndicator({
        scrollTop: 250,
        clientHeight: 500,
        scrollHeight: 1000,
      }),
    ).toEqual({
      overflow: true,
      heightRatio: 0.5,
      topRatio: 0.25,
      canScrollDown: true,
    });
  });

  it("stops the thumb at the bottom and hides the down cue", () => {
    expect(
      getTocScrollIndicator({
        scrollTop: 500,
        clientHeight: 500,
        scrollHeight: 1000,
      }),
    ).toEqual({
      overflow: true,
      heightRatio: 0.5,
      topRatio: 0.5,
      canScrollDown: false,
    });
  });

  it("keeps a visible minimum thumb for very long lists", () => {
    expect(
      getTocScrollIndicator({
        scrollTop: 9900,
        clientHeight: 100,
        scrollHeight: 10_000,
      }),
    ).toEqual({
      overflow: true,
      heightRatio: 0.08,
      topRatio: 0.92,
      canScrollDown: false,
    });
  });
});
