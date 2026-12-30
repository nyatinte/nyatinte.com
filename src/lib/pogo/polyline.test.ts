import { describe, expect, it } from "vite-plus/test";
import type { Point2D } from "./coords";
import { buildPolylineGeometry, filterPolylinePoints } from "./polyline";

const SQUARE: Array<Point2D> = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
  { x: 0, y: 0 },
];

describe("filterPolylinePoints", () => {
  it("最小長より短い連続する辺を落とす", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 0.5, y: 0 },
      { x: 4, y: 0 },
      { x: 4.5, y: 0 },
    ];
    expect(filterPolylinePoints(points, 2, false)).toEqual([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    ]);
  });

  it("閉じた経路の重複した終点を除く", () => {
    expect(filterPolylinePoints(SQUARE, 0.5, true)).toHaveLength(4);
  });
});

describe("buildPolylineGeometry", () => {
  it("閉じた経路を最後から最初への線分で閉じる", () => {
    const geometry = buildPolylineGeometry(SQUARE, true, 0.5);
    expect(geometry).not.toBeNull();
    expect(Array.from(geometry!.vertices)).toEqual([
      0, 0, 10, 0, 10, 10, 0, 10,
    ]);
    expect(Array.from(geometry!.indices)).toEqual([0, 1, 1, 2, 2, 3, 3, 0]);
  });

  it("開いた折れ線は開いたままにする", () => {
    const geometry = buildPolylineGeometry(SQUARE.slice(0, 3), false, 0.5);
    expect(Array.from(geometry!.indices)).toEqual([0, 1, 1, 2]);
  });

  it("辺が足りない経路を拒否する", () => {
    expect(buildPolylineGeometry([{ x: 0, y: 0 }], false, 0.5)).toBeNull();
    expect(
      buildPolylineGeometry(
        [
          { x: 0, y: 0 },
          { x: 5, y: 0 },
        ],
        true,
        0.5,
      ),
    ).toBeNull();
  });
});
