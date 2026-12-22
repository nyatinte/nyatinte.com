import {
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TERRAIN_MIN_EDGE_PX,
  TIP_RADIUS,
} from "../../lib/pogo/constants";
import { clamp, type Point2D } from "../../lib/pogo/coords";
import type { TerrainPolyline } from "../../lib/pogo/simulate-types";

export const STAGE_WIDTH = 4400;
export const STAGE_HEIGHT = 2800;
export const START_PAD_Y = 2400;
export const LOWER_FLOOR_Y = 2520;
export const FLOOR_Y = 2720;
export const GOAL_SURFACE_Y = 1140;
export const SPAWN = { x: 260, y: START_PAD_Y } as const;
export const STAGE_BOUNDS = {
  maxX: 4320,
  maxY: 2520,
  minX: 0,
  minY: 80,
} as const;
export const GOAL_ZONE = {
  maxX: 1020,
  maxY: GOAL_SURFACE_Y + 30,
  minX: 820,
  minY: GOAL_SURFACE_Y - 105,
} as const;

export const BODY_WIDTH = PLAYER_WIDTH;
export const BODY_HEIGHT = PLAYER_HEIGHT;
export const STICK_WIDTH = 6;
export const TIP_SIZE = TIP_RADIUS * 2;

function dedupeAdjacent(
  points: ReadonlyArray<Point2D>,
  minEdgePx: number,
  closed: boolean,
): Array<Point2D> {
  const result: Array<Point2D> = [];
  for (const point of points) {
    const prev = result.at(-1);
    if (!prev || Math.hypot(point.x - prev.x, point.y - prev.y) >= minEdgePx) {
      result.push(point);
    }
  }
  if (
    closed &&
    result.length > 1 &&
    Math.hypot(result[0].x - result.at(-1)!.x, result[0].y - result.at(-1)!.y) <
      minEdgePx
  ) {
    result.pop();
  }
  return result;
}

function filletOpenPolyline(
  points: ReadonlyArray<Point2D>,
  defaultRadius: number,
  maxStepDeg = 12,
): Array<Point2D> {
  if (points.length < 3) {
    return [...points];
  }
  const result: Array<Point2D> = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const inDx = curr.x - prev.x;
    const inDy = curr.y - prev.y;
    const outDx = next.x - curr.x;
    const outDy = next.y - curr.y;
    const lenIn = Math.hypot(inDx, inDy);
    const lenOut = Math.hypot(outDx, outDy);
    if (lenIn < 1e-6 || lenOut < 1e-6) {
      result.push(curr);
      continue;
    }
    const uIn = { x: inDx / lenIn, y: inDy / lenIn };
    const uOut = { x: outDx / lenOut, y: outDy / lenOut };
    const theta = Math.acos(clamp(uIn.x * uOut.x + uIn.y * uOut.y, -1, 1));
    if (theta < Math.PI / 180) {
      result.push(curr);
      continue;
    }
    const tanHalf = Math.tan(theta / 2);
    const maxSetback = 0.45 * Math.min(lenIn, lenOut);
    const setback = Math.min(defaultRadius * tanHalf, maxSetback);
    const radiusEff = setback / tanHalf;
    const t1 = {
      x: curr.x - uIn.x * setback,
      y: curr.y - uIn.y * setback,
    };
    const t2 = {
      x: curr.x + uOut.x * setback,
      y: curr.y + uOut.y * setback,
    };
    const bisX = uOut.x - uIn.x;
    const bisY = uOut.y - uIn.y;
    const bisLen = Math.hypot(bisX, bisY);
    if (bisLen < 1e-6) {
      result.push(curr);
      continue;
    }
    const distToCenter = radiusEff / Math.cos(theta / 2);
    const center = {
      x: curr.x + (bisX / bisLen) * distToCenter,
      y: curr.y + (bisY / bisLen) * distToCenter,
    };
    const startAngle = Math.atan2(t1.y - center.y, t1.x - center.x);
    const endAngle = Math.atan2(t2.y - center.y, t2.x - center.x);
    const deltaAngle = Math.atan2(
      Math.sin(endAngle - startAngle),
      Math.cos(endAngle - startAngle),
    );
    const thetaDeg = (theta * 180) / Math.PI;
    const steps = Math.max(
      2,
      Math.min(
        Math.ceil(thetaDeg / maxStepDeg),
        Math.floor((radiusEff * theta) / 4),
      ),
    );
    for (let step = 0; step <= steps; step += 1) {
      const angle = startAngle + (step / steps) * deltaAngle;
      result.push({
        x: Math.round((center.x + radiusEff * Math.cos(angle)) * 100) / 100,
        y: Math.round((center.y + radiusEff * Math.sin(angle)) * 100) / 100,
      });
    }
  }
  result.push(points.at(-1)!);
  return dedupeAdjacent(result, TERRAIN_MIN_EDGE_PX, false);
}

function appendArc(
  points: Array<Point2D>,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  maxStepDeg = 12,
): void {
  const delta = endAngle - startAngle;
  const arcDeg = (Math.abs(delta) * 180) / Math.PI;
  const steps = Math.max(
    2,
    Math.min(
      Math.ceil(arcDeg / maxStepDeg),
      Math.floor((radius * Math.abs(delta)) / 4),
    ),
  );
  for (let step = 0; step <= steps; step += 1) {
    const angle = startAngle + (step / steps) * delta;
    points.push({
      x: Math.round((cx + radius * Math.cos(angle)) * 100) / 100,
      y: Math.round((cy + radius * Math.sin(angle)) * 100) / 100,
    });
  }
}

function roundedPlatform(
  leftX: number,
  rightX: number,
  topY: number,
  bottomY: number,
  radius?: number,
): TerrainPolyline {
  const width = rightX - leftX;
  const height = bottomY - topY;
  const r = Math.min(
    radius ?? Math.min(width / 2, height / 2),
    width / 2,
    height / 2,
  );
  const raw: Array<Point2D> = [];
  appendArc(raw, leftX + r, topY + r, r, Math.PI, 1.5 * Math.PI);
  appendArc(raw, rightX - r, topY + r, r, 1.5 * Math.PI, 2 * Math.PI);
  appendArc(raw, rightX - r, bottomY - r, r, 0, 0.5 * Math.PI);
  appendArc(raw, leftX + r, bottomY - r, r, 0.5 * Math.PI, Math.PI);
  return {
    closed: true,
    points: dedupeAdjacent(raw, TERRAIN_MIN_EDGE_PX, true),
  };
}

const CURVE_POINTS: Array<Point2D> = [];
appendArc(CURVE_POINTS, 1540, 2107, 150, -Math.PI / 2, -0.25, 10);

const SURFACE_CORNERS: ReadonlyArray<Point2D> = [
  { x: 0, y: START_PAD_Y },
  { x: 520, y: START_PAD_Y },
  { x: 820, y: 2227 },
  { x: 960, y: 2227 },
  { x: 960, y: 2137 },
  { x: 1160, y: 2137 },
  { x: 1160, y: 2047 },
  { x: 1360, y: 2047 },
  { x: 1360, y: 1957 },
  { x: 1540, y: 1957 },
  ...CURVE_POINTS.slice(1),
  { x: 1760, y: 2085 },
  { x: 1900, y: 2085 },
];

export const STAGE_SURFACE: Array<Point2D> = filletOpenPolyline(
  SURFACE_CORNERS,
  18,
);

const surfaceEnd = STAGE_SURFACE.at(-1)!;
const surfaceStart = STAGE_SURFACE[0];

export const STAGE_TERRAIN: TerrainPolyline = {
  closed: true,
  points: [
    ...STAGE_SURFACE,
    { x: surfaceEnd.x, y: LOWER_FLOOR_Y },
    { x: STAGE_WIDTH, y: LOWER_FLOOR_Y },
    { x: STAGE_WIDTH, y: FLOOR_Y },
    { x: surfaceStart.x, y: FLOOR_Y },
  ],
};

export const STAGE_PLATFORMS: ReadonlyArray<TerrainPolyline> = [
  roundedPlatform(2030, 2210, 2010, 2064),
  roundedPlatform(2290, 2470, 1910, 1964),
  roundedPlatform(2550, 2730, 1810, 1864),
  roundedPlatform(2820, 3000, 1700, 1754),
  roundedPlatform(3030, 3210, 1590, 1644),
  roundedPlatform(3240, 3390, 1480, 1534, 24),
  roundedPlatform(3410, 3590, 1370, 1424),
  roundedPlatform(2200, 3350, 1260, 1330, 20),
  roundedPlatform(1900, 2100, 1200, 1254),
  roundedPlatform(1660, 1800, 1140, 1194),
  roundedPlatform(1400, 1540, 1140, 1194),
  roundedPlatform(1140, 1280, 1140, 1194),
  roundedPlatform(700, 1060, GOAL_SURFACE_Y, GOAL_SURFACE_Y + 120, 30),
  roundedPlatform(2040, 2150, 2410, 2464, 24),
  roundedPlatform(1905, 2015, 2300, 2354, 24),
  roundedPlatform(2040, 2150, 2190, 2244, 24),
  roundedPlatform(1905, 2015, 2080, 2134, 24),
];

export const STAGE_TERRAINS: ReadonlyArray<TerrainPolyline> = [
  STAGE_TERRAIN,
  ...STAGE_PLATFORMS,
];
