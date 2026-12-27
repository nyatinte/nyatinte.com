import { describe, expect, it } from "vite-plus/test";
import { getActiveHeadingId } from "./toc-visibility";

describe("getActiveHeadingId", () => {
  it("returns an empty id when there are no headings", () => {
    expect(
      getActiveHeadingId({
        headingPositions: [],
        viewportHeight: 1000,
      }),
    ).toBe("");
  });

  it("defaults to the first heading before it reaches the reading zone", () => {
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

  it("activates the heading in the reading zone", () => {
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

  it("uses scroll margin as the minimum reading zone on short viewports", () => {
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

  it("keeps the last heading active after it leaves the viewport", () => {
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
