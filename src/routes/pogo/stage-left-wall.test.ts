import { beforeAll, describe, expect, it } from "vite-plus/test";
import { FIXED_STEP_MS, TIP_RADIUS } from "../../lib/pogo/constants";
import { loadPhysics } from "../../lib/pogo/physics-load";
import { createPogoSimulation } from "../../lib/pogo/simulate";
import type { PogoInputState } from "../../lib/pogo/simulate-types";
import { GOAL_ZONE, SPAWN, STAGE_BOUNDS, STAGE_TERRAINS } from "./stage-layout";

const LEFT_ESCAPE: PogoInputState = { jump: true, left: true, right: false };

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
  it("falls off the open left edge and respawns at the start", async () => {
    const sim = await createPogoSimulation(config());
    try {
      let respawned = false;
      let respawnTipX = Number.NaN;
      let respawnTipY = Number.NaN;
      for (let step = 0; step < 2400; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, LEFT_ESCAPE);
        if (snapshot.respawns > 0) {
          respawned = true;
          respawnTipX = snapshot.tip.x;
          respawnTipY = snapshot.tip.y;
          break;
        }
      }
      expect(respawned).toBe(true);
      expect(respawnTipX).toBeCloseTo(SPAWN.x, 1);
      expect(respawnTipY).toBeCloseTo(SPAWN.y - TIP_RADIUS, 1);
    } finally {
      sim.destroy();
    }
  });
});
