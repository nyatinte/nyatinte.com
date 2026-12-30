import { describe, expect, it } from "vite-plus/test";
import { getActiveHeadingId } from "./toc-visibility";

describe("getActiveHeadingId", () => {
  it("見出しがないときは空の id を返す", () => {
    expect(
      getActiveHeadingId({
        headingPositions: [],
        viewportHeight: 1000,
      }),
    ).toBe("");
  });

  it("読み取りゾーンに届く前は最初の見出しをデフォルトにする", () => {
    expect(
      getActiveHeadingId({
        headingPositions: [
          { id: "one", top: 620 },
          { id: "two", top: 1400 },
        ],
        viewportHeight: 1000,
      }),
    ).toBe("one");
  });

  it("読み取りゾーンにある見出しをアクティブにする", () => {
    expect(
      getActiveHeadingId({
        headingPositions: [
          { id: "one", top: -500 },
          { id: "two", top: 100 },
        ],
        viewportHeight: 1000,
      }),
    ).toBe("two");
  });

  it("短いビューポートでは scroll margin を最小の読み取りゾーンとして使う", () => {
    expect(
      getActiveHeadingId({
        headingPositions: [
          { id: "one", top: -200 },
          { id: "two", top: 96 },
        ],
        viewportHeight: 400,
      }),
    ).toBe("two");
  });

  it("最後の見出しがビューポートから外れてもアクティブに保つ", () => {
    expect(
      getActiveHeadingId({
        headingPositions: [
          { id: "one", top: -100 },
          { id: "two", top: -1 },
        ],
        viewportHeight: 1000,
      }),
    ).toBe("two");
  });
});
