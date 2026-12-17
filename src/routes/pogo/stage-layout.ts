import {
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TERRAIN_MIN_EDGE_PX,
  TIP_RADIUS,
} from "../../lib/pogo/constants";
import { clamp, type Point2D } from "../../lib/pogo/coords";
import type { TerrainPolyline } from "../../lib/pogo/simulate-types";

export const STAGE_WIDTH = 7800;
export const STAGE_HEIGHT = 2800;
export const START_PAD_Y = 2480;
export const FLOOR_Y = 2680;
export const CHECKPOINT_Y = 460;
export const GOAL_SURFACE_Y = 160;
export const SPAWN = { x: 280, y: START_PAD_Y } as const;
export const STAGE_BOUNDS = {
  maxX: 7720,
  maxY: 2680,
  minX: 80,
  minY: 120,
} as const;
export const GOAL_ZONE = {
  maxX: 7680,
  maxY: GOAL_SURFACE_Y + 30,
  minX: 7500,
  minY: GOAL_SURFACE_Y - 105,
} as const;
export const LEFT_WALL_OUTER_X = 0;
export const LEFT_WALL_INNER_X = 80;
export const RIGHT_WALL_INNER_X = 7720;
export const RIGHT_WALL_OUTER_X = STAGE_WIDTH;
export const WALL_TOP_Y = 0;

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

const PLAYABLE_SURFACE_CORNERS: ReadonlyArray<Point2D> = [
  { x: LEFT_WALL_INNER_X, y: WALL_TOP_Y },
  { x: LEFT_WALL_INNER_X, y: START_PAD_Y },
  { x: 560, y: START_PAD_Y },
  { x: 740, y: 2405 },
  { x: 960, y: 2405 },
  { x: 1140, y: 2330 },
  { x: 1550, y: 2330 },
  { x: 1550, y: 1780 },
  { x: 1920, y: 1780 },
  { x: 1970, y: 1885 },
  { x: 2090, y: 1885 },
  { x: 2140, y: 1990 },
  { x: 2540, y: 1990 },
  { x: 2540, y: 1240 },
  { x: 3040, y: 1240 },
  { x: 3040, y: 800 },
  { x: 3320, y: 800 },
  { x: 3370, y: 890 },
  { x: 3490, y: 890 },
  { x: 3540, y: 980 },
  { x: 3940, y: 980 },
  { x: 3940, y: CHECKPOINT_Y },
  { x: 4300, y: CHECKPOINT_Y },
  { x: 4560, y: 760 },
  { x: 4720, y: 760 },
  { x: 4720, y: 860 },
  { x: 4780, y: 860 },
  { x: 4780, y: 980 },
  { x: 5820, y: 980 },
  { x: 5820, y: 570 },
  { x: 6620, y: 570 },
  { x: 6620, y: 480 },
  { x: 7480, y: 480 },
  { x: 7480, y: GOAL_SURFACE_Y },
  { x: RIGHT_WALL_INNER_X, y: GOAL_SURFACE_Y },
  { x: RIGHT_WALL_INNER_X, y: WALL_TOP_Y },
];

export const STAGE_SURFACE: Array<Point2D> = [
  { x: LEFT_WALL_OUTER_X, y: WALL_TOP_Y },
  ...filletOpenPolyline(PLAYABLE_SURFACE_CORNERS, 32),
  { x: RIGHT_WALL_OUTER_X, y: WALL_TOP_Y },
];

const surfaceEnd = STAGE_SURFACE.at(-1)!;
const surfaceStart = STAGE_SURFACE[0];

export const STAGE_TERRAIN: TerrainPolyline = {
  closed: true,
  points: [
    ...STAGE_SURFACE,
    { x: surfaceEnd.x, y: FLOOR_Y },
    { x: surfaceStart.x, y: FLOOR_Y },
  ],
};

export const STAGE_PLATFORMS: ReadonlyArray<TerrainPolyline> = [
  roundedPlatform(1300, 1380, 1690, 2190, 40),
  roundedPlatform(1980, 2180, 1675, 1731),
  roundedPlatform(2240, 2440, 1565, 1621),
  roundedPlatform(1980, 2180, 1455, 1511),
  roundedPlatform(2240, 2450, 1345, 1401),
  roundedPlatform(2730, 2920, 1080, 1120),
  roundedPlatform(2730, 2920, 915, 955),
  roundedPlatform(3390, 3580, 690, 746),
  roundedPlatform(3650, 3840, 575, 631),
  roundedPlatform(4790, 4980, 730, 770),
  roundedPlatform(5050, 5240, 690, 730),
  roundedPlatform(5310, 5500, 650, 690),
  roundedPlatform(5570, 5760, 610, 650),
  roundedPlatform(6000, 6450, 340, 380, 20),
  roundedPlatform(6960, 7150, 370, 426),
  roundedPlatform(7220, 7410, 260, 316),
];

export const STAGE_TERRAINS: ReadonlyArray<TerrainPolyline> = [
  STAGE_TERRAIN,
  ...STAGE_PLATFORMS,
];
