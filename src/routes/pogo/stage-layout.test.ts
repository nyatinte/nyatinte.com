import { describe, expect, it } from "vite-plus/test";
import { TERRAIN_MIN_EDGE_PX } from "../../lib/pogo/constants";
import type { Point2D } from "../../lib/pogo/coords";
import { buildPolylineGeometry } from "../../lib/pogo/polyline";
import {
  FLOOR_Y,
  SPAWN,
  STAGE_PLATFORMS,
  STAGE_TERRAIN,
  STAGE_TERRAINS,
  STAGE_WIDTH,
  START_PAD_Y,
} from "./stage-layout";

function orient(a: Point2D, b: Point2D, c: Point2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function segmentsIntersect(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
): boolean {
  if (
    Math.max(a1.x, a2.x) < Math.min(b1.x, b2.x) ||
    Math.max(b1.x, b2.x) < Math.min(a1.x, a2.x) ||
    Math.max(a1.y, a2.y) < Math.min(b1.y, b2.y) ||
    Math.max(b1.y, b2.y) < Math.min(a1.y, a2.y)
  ) {
    return false;
  }
  const o1 = orient(a1, a2, b1);
  const o2 = orient(a1, a2, b2);
  const o3 = orient(b1, b2, a1);
  const o4 = orient(b1, b2, a2);
  return o1 * o2 <= 0 && o3 * o4 <= 0;
}

function edgesOf(points: ReadonlyArray<Point2D>, closed: boolean) {
  const count = closed ? points.length : points.length - 1;
  return Array.from({ length: count }, (_, index) => ({
    from: points[index],
    to: points[(index + 1) % points.length],
  }));
}

describe("stage layout geometry", () => {
  it("includes floating platforms inside the stage with valid non-intersecting geometry", () => {
    expect(STAGE_PLATFORMS.length).toBeGreaterThanOrEqual(10);
    expect(SPAWN.x).toBeGreaterThan(0);
    expect(SPAWN.x).toBeLessThan(STAGE_WIDTH);
    expect(SPAWN.y).toBe(START_PAD_Y);
    const mainEdges = edgesOf(STAGE_TERRAIN.points, STAGE_TERRAIN.closed);

    for (let i = 0; i < STAGE_PLATFORMS.length; i += 1) {
      const platform = STAGE_PLATFORMS[i];
      expect(platform.closed).toBe(true);
      expect(
        buildPolylineGeometry(
          platform.points,
          platform.closed,
          TERRAIN_MIN_EDGE_PX,
        ),
      ).not.toBeNull();

      for (const point of platform.points) {
        expect(point.x).toBeGreaterThan(0);
        expect(point.x).toBeLessThan(STAGE_WIDTH);
        expect(point.y).toBeGreaterThan(0);
        expect(point.y).toBeLessThan(FLOOR_Y);
      }

      const platformEdges = edgesOf(platform.points, platform.closed);
      for (const edge of platformEdges) {
        for (const mainEdge of mainEdges) {
          expect(
            segmentsIntersect(edge.from, edge.to, mainEdge.from, mainEdge.to),
          ).toBe(false);
        }
        for (let j = i + 1; j < STAGE_PLATFORMS.length; j += 1) {
          const otherEdges = edgesOf(
            STAGE_PLATFORMS[j].points,
            STAGE_PLATFORMS[j].closed,
          );
          for (const otherEdge of otherEdges) {
            expect(
              segmentsIntersect(
                edge.from,
                edge.to,
                otherEdge.from,
                otherEdge.to,
              ),
            ).toBe(false);
          }
        }
      }
    }
  });

  it("keeps every terrain edge at or above the minimum sampling length", () => {
    for (const polyline of STAGE_TERRAINS) {
      for (const edge of edgesOf(polyline.points, polyline.closed)) {
        expect(
          Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y),
        ).toBeGreaterThanOrEqual(TERRAIN_MIN_EDGE_PX);
      }
    }
  });
});
