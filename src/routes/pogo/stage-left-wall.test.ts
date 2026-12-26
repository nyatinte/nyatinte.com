import { beforeAll, describe, expect, it } from "vite-plus/test";
import { FIXED_STEP_MS } from "../../lib/pogo/constants";
import { loadPhysics } from "../../lib/pogo/physics-load";
import { createPogoSimulation } from "../../lib/pogo/simulate";
import type { PogoInputState } from "../../lib/pogo/simulate-types";
import {
  GOAL_ZONE,
  SPAWN,
  STAGE_BOUNDS,
  STAGE_TERRAINS,
  STAGE_WIDTH,
  START_PAD_Y,
} from "./stage-layout";

const LEFT_ESCAPE: PogoInputState = { jump: true, left: true, right: false };
const IDLE: PogoInputState = { jump: false, left: false, right: false };

function config(spawn = SPAWN) {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: STAGE_TERRAINS,
  };
}

beforeAll(async () => {
  await loadPhysics();
});

describe("stage start without left wall", () => {
  it("starts on the open pad and spans the intended width", () => {
    expect(SPAWN.y).toBe(START_PAD_Y);
    expect(SPAWN.x).toBeGreaterThan(0);
    expect(SPAWN.x).toBeLessThan(STAGE_WIDTH);
  });

  it("does not respawn while settling on the start pad", async () => {
    const sim = await createPogoSimulation(config());
    try {
      for (let step = 0; step < 240; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, IDLE);
        expect(snapshot.respawns).toBe(0);
      }
    } finally {
      sim.destroy();
    }
  });

  it("falls off the open left edge and respawns at the start", async () => {
    const sim = await createPogoSimulation(config());
    try {
      let respawned = false;
      for (let step = 0; step < 2400; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, LEFT_ESCAPE);
        if (snapshot.respawns > 0) {
          respawned = true;
          break;
        }
      }
      expect(respawned).toBe(true);
    } finally {
      sim.destroy();
    }
  });
});
