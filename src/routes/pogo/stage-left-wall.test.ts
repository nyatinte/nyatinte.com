import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BOOST_POWER_MAX,
  FIXED_STEP_MS,
  TIP_RADIUS,
} from "../../lib/pogo/constants";
import { apexPxFromBp } from "../../lib/pogo/launch";
import { loadRapier } from "../../lib/pogo/rapier-load";
import { createPogoSimulation } from "../../lib/pogo/simulate";
import type { PogoInputState } from "../../lib/pogo/simulate-types";
import {
  FLOOR_Y,
  GOAL_ZONE,
  LEFT_WALL_INNER_X,
  LEFT_WALL_OUTER_X,
  RIGHT_WALL_INNER_X,
  RIGHT_WALL_OUTER_X,
  SPAWN,
  STAGE_BOUNDS,
  STAGE_TERRAIN,
  STAGE_WIDTH,
  START_PAD_Y,
  WALL_TOP_Y,
} from "./stage-layout";

const LEFT_ESCAPE: PogoInputState = { jump: true, left: true, right: false };
const ESCAPE_STEPS = 2400;
const MIN_TIP_X = LEFT_WALL_INNER_X - TIP_RADIUS;

function config() {
  return {
    goalZone: GOAL_ZONE,
    spawn: SPAWN,
    stageBounds: STAGE_BOUNDS,
    terrain: [STAGE_TERRAIN],
  };
}

beforeAll(async () => {
  await loadRapier();
});

describe("stage left wall", () => {
  it("R3 非線形ブースト数式 keeps the wall above the charged hop and inside the stage", () => {
    expect(START_PAD_Y - WALL_TOP_Y).toBeGreaterThan(
      apexPxFromBp(BOOST_POWER_MAX),
    );
    expect(LEFT_WALL_OUTER_X).toBeLessThan(LEFT_WALL_INNER_X);
    expect(RIGHT_WALL_INNER_X).toBeLessThan(RIGHT_WALL_OUTER_X);
    expect(LEFT_WALL_INNER_X).toBeLessThan(SPAWN.x);
  });

  it("closes the ground solid to both stage edges", () => {
    const points = STAGE_TERRAIN.points;
    expect(points).toContainEqual({ x: LEFT_WALL_OUTER_X, y: FLOOR_Y });
    expect(points).toContainEqual({ x: STAGE_WIDTH, y: FLOOR_Y });

    const edges = points.map((point, index) => ({
      from: point,
      to: points[(index + 1) % points.length],
    }));
    expect(edges).toContainEqual({
      from: { x: LEFT_WALL_OUTER_X, y: FLOOR_Y },
      to: { x: LEFT_WALL_OUTER_X, y: WALL_TOP_Y },
    });
    expect(edges).toContainEqual({
      from: { x: RIGHT_WALL_OUTER_X, y: WALL_TOP_Y },
      to: { x: RIGHT_WALL_OUTER_X, y: FLOOR_Y },
    });
  });

  it("does not leave the terrain while holding jump and left", async () => {
    const sim = await createPogoSimulation(config());
    try {
      for (let step = 0; step < ESCAPE_STEPS; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, LEFT_ESCAPE);
        expect(snapshot.respawns, `respawned at step ${step}`).toBe(0);
        expect(
          snapshot.tip.x,
          `tip escaped left at step ${step}`,
        ).toBeGreaterThanOrEqual(MIN_TIP_X);
        expect(snapshot.tip.y, `tip fell at step ${step}`).toBeLessThanOrEqual(
          FLOOR_Y,
        );
      }
    } finally {
      sim.destroy();
    }
  });
});
