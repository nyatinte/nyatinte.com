import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  AIR_DRAG_Y_PER_SEC,
  FIXED_STEP_MS,
  GRAVITY_PX_PER_SEC2,
  REPORT_PX_PER_M,
} from "./constants";
import type { Point2D } from "./coords";
import { loadPhysics } from "./physics-load";
import { createPogoSimulation } from "./simulate";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";

const PAD_Y = 300;
const NONE: PogoInputState = { jump: false, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 3500, minX: 80, minY: -3000 };

function config(spawn: Point2D): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: 0, y: PAD_Y },
          { x: 800, y: PAD_Y },
        ],
      },
    ],
  };
}

function dragFallTimeSec(dropPx: number): number {
  const k = AIR_DRAG_Y_PER_SEC;
  const g = GRAVITY_PX_PER_SEC2;
  let low = 0;
  let high = 1;
  const dropAt = (timeSec: number): number =>
    (g / k) * timeSec - (g / (k * k)) * (1 - Math.exp(-k * timeSec));
  while (dropAt(high) < dropPx) {
    high *= 2;
  }
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2;
    if (dropAt(mid) < dropPx) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

beforeAll(async () => {
  await loadPhysics();
});

describe("R4 4G重力", () => {
  it("R4 4G重力 57m落下の時間がスケール重力での垂直抵抗式と一致する", async () => {
    const dropPx = 57 * REPORT_PX_PER_M;
    const sim = await createPogoSimulation(
      config({ x: 200, y: PAD_Y - dropPx }),
    );
    try {
      let elapsedMs = 0;
      for (let step = 0; step < 400; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, NONE);
        elapsedMs += FIXED_STEP_MS;
        if (snapshot.grounded) {
          break;
        }
      }
      const expectedMs = dragFallTimeSec(dropPx) * 1000;
      expect(
        Math.abs(elapsedMs - expectedMs) / expectedMs,
        `elapsed=${elapsedMs}ms expected=${expectedMs}ms`,
      ).toBeLessThanOrEqual(0.02);
    } finally {
      sim.destroy();
    }
  });
});
