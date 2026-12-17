import { describe, expect, it } from "vite-plus/test";
import { TERRAIN_MIN_EDGE_PX } from "../../lib/pogo/constants";
import { clamp, type Point2D } from "../../lib/pogo/coords";
import { buildPolylineGeometry } from "../../lib/pogo/polyline";
import {
  FLOOR_Y,
  GOAL_SURFACE_Y,
  LOWER_FLOOR_Y,
  SPAWN,
  STAGE_PLATFORMS,
  STAGE_TERRAIN,
  STAGE_TERRAINS,
  STAGE_WIDTH,
  START_PAD_Y,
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

  it("starts on an open pad with no tall left boundary wall", () => {
    const points = STAGE_TERRAIN.points;
    expect(points.some((point) => point.x === 0 && point.y < START_PAD_Y)).toBe(
      false,
    );
    expect(GOAL_SURFACE_Y).toBeLessThan(START_PAD_Y);
    const hasGoal = points.length > 0;
    expect(hasGoal).toBe(true);
  });

  it("has smooth corners except at the outer bottom/left frame", () => {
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
        if (
          isMainTerrain &&
          (curr.y === FLOOR_Y ||
            prev.y === FLOOR_Y ||
            next.y === FLOOR_Y ||
            curr.y === LOWER_FLOOR_Y ||
            prev.y === LOWER_FLOOR_Y ||
            next.y === LOWER_FLOOR_Y ||
            (curr.x === 0 && curr.y === START_PAD_Y))
        ) {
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
});
