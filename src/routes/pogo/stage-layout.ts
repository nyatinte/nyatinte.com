import type { Point2D } from "../../lib/pogo/coords";
import type { TerrainPolyline } from "../../lib/pogo/simulate-types";

export const STAGE_WIDTH = 5600;
export const STAGE_HEIGHT = 2800;
export const START_PAD_Y = 2480;
export const FLOOR_Y = 2680;
export const GOAL_SURFACE_Y = 680;
export const SPAWN = { x: 300, y: START_PAD_Y } as const;
export const STAGE_BOUNDS = {
  maxX: 5480,
  maxY: 2680,
  minX: 80,
  minY: 200,
} as const;
export const GOAL_ZONE = {
  maxX: 5440,
  maxY: 710,
  minX: 5140,
  minY: 575,
} as const;
export const LEFT_WALL_OUTER_X = 0;
export const LEFT_WALL_INNER_X = 80;
export const RIGHT_WALL_INNER_X = 5480;
export const RIGHT_WALL_OUTER_X = STAGE_WIDTH;
export const WALL_TOP_Y = 0;

export const BODY_WIDTH = 18;
export const BODY_HEIGHT = 44;
export const STICK_WIDTH = 6;
export const TIP_SIZE = 10;

export const STAGE_SURFACE: Array<Point2D> = [
  { x: LEFT_WALL_OUTER_X, y: WALL_TOP_Y },
  { x: LEFT_WALL_INNER_X, y: WALL_TOP_Y },
  { x: 80, y: 2480 },
  { x: 720, y: 2480 },
  { x: 720, y: 2420 },
  { x: 1040, y: 2420 },
  { x: 1040, y: 2360 },
  { x: 1320, y: 2360 },
  { x: 1680, y: 2290 },
  { x: 1840, y: 2290 },
  { x: 1840, y: 2230 },
  { x: 1960, y: 2230 },
  { x: 1960, y: 2135 },
  { x: 2160, y: 2135 },
  { x: 2160, y: 2035 },
  { x: 2340, y: 2035 },
  { x: 2440, y: 1985 },
  { x: 2600, y: 1985 },
  { x: 2600, y: 1880 },
  { x: 2760, y: 1880 },
  { x: 2760, y: 1770 },
  { x: 2900, y: 1770 },
  { x: 2900, y: 1660 },
  { x: 3040, y: 1660 },
  { x: 3040, y: 1550 },
  { x: 3200, y: 1550 },
  { x: 3200, y: 1440 },
  { x: 3340, y: 1440 },
  { x: 3340, y: 1330 },
  { x: 3480, y: 1330 },
  { x: 3480, y: 1220 },
  { x: 3720, y: 1220 },
  { x: 3720, y: 1115 },
  { x: 3640, y: 1115 },
  { x: 3640, y: 1095 },
  { x: 4040, y: 1095 },
  { x: 4040, y: 990 },
  { x: 3960, y: 990 },
  { x: 3960, y: 970 },
  { x: 4300, y: 970 },
  { x: 4660, y: 900 },
  { x: 4980, y: 900 },
  { x: 4980, y: 790 },
  { x: 5140, y: 790 },
  { x: 5140, y: 680 },
  { x: 5480, y: 680 },
  { x: RIGHT_WALL_INNER_X, y: WALL_TOP_Y },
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
