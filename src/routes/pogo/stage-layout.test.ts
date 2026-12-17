import { describe, expect, it } from "vite-plus/test";
import { CHARGED_APEX_PX, TERRAIN_MIN_EDGE_PX } from "../../lib/pogo/constants";
import { clamp, type Point2D } from "../../lib/pogo/coords";
import { buildPolylineGeometry } from "../../lib/pogo/polyline";
import {
  FLOOR_Y,
  LEFT_WALL_INNER_X,
  RIGHT_WALL_INNER_X,
  STAGE_PLATFORMS,
  STAGE_TERRAIN,
  STAGE_TERRAINS,
  WALL_TOP_Y,
} from "./stage-layout";

const MAX_CORNER_TURN_DEG = 25;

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
  it("includes floating platforms inside the playable bounds with valid non-intersecting geometry", () => {
    expect(STAGE_PLATFORMS.length).toBeGreaterThanOrEqual(4);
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
        expect(point.x).toBeGreaterThan(LEFT_WALL_INNER_X);
        expect(point.x).toBeLessThan(RIGHT_WALL_INNER_X);
        expect(point.y).toBeGreaterThan(WALL_TOP_Y);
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

  it("has no sharp corners except intentional outer wall frame vertices", () => {
    for (const polyline of STAGE_TERRAINS) {
      const points = polyline.points;
      const isMainTerrain = polyline === STAGE_TERRAIN;
      const edges = edgesOf(points, polyline.closed);
      for (const edge of edges) {
        expect(
          Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y),
        ).toBeGreaterThanOrEqual(TERRAIN_MIN_EDGE_PX);
      }

      const start = polyline.closed ? 0 : 1;
      const end = polyline.closed ? points.length : points.length - 1;
      for (let i = start; i < end; i += 1) {
        const prev = points[(i - 1 + points.length) % points.length];
        const curr = points[i];
        const next = points[(i + 1) % points.length];
        if (isMainTerrain && (curr.y === WALL_TOP_Y || curr.y === FLOOR_Y)) {
          continue;
        }
        const v1 = { x: curr.x - prev.x, y: curr.y - prev.y };
        const v2 = { x: next.x - curr.x, y: next.y - curr.y };
        const len1 = Math.hypot(v1.x, v1.y);
        const len2 = Math.hypot(v2.x, v2.y);
        const dot = (v1.x * v2.x + v1.y * v2.y) / (len1 * len2);
        const turnDeg = (Math.acos(clamp(dot, -1, 1)) * 180) / Math.PI;
        expect(turnDeg).toBeLessThanOrEqual(MAX_CORNER_TURN_DEG);
      }
    }
  });

  it("contains tall vertical wall spans for wall-jumping", () => {
    let maxVerticalSpan = 0;
    for (const polyline of STAGE_TERRAINS) {
      const edges = edgesOf(polyline.points, polyline.closed);
      for (const edge of edges) {
        if (Math.abs(edge.to.x - edge.from.x) < 1) {
          if (edge.from.y !== WALL_TOP_Y && edge.to.y !== WALL_TOP_Y) {
            maxVerticalSpan = Math.max(
              maxVerticalSpan,
              Math.abs(edge.to.y - edge.from.y),
            );
          }
        }
      }
    }
    expect(maxVerticalSpan).toBeGreaterThan(CHARGED_APEX_PX * 2);
  });
});
