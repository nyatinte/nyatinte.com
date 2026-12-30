import { describe, expect, it } from "vite-plus/test";
import { getTocScrollIndicator } from "./toc-scroll-indicator";

describe("getTocScrollIndicator", () => {
  it("リストがオーバーフローしないときはキューを隠す", () => {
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

  it("オーバーフローするリストの先頭でのつまみを計算する", () => {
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

  it("リストの中間でつまみを比例して中央に置く", () => {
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

  it("つまみを末尾で止め下方向のキューを隠す", () => {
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

  it("非常に長いリストでもつまみの最小サイズを確保して表示する", () => {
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
