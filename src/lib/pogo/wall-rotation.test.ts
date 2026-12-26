import { beforeAll, describe, expect, it } from "vite-plus/test";
import { stepPogo } from "./cycle";
import { loadPhysics } from "./physics-load";
import { createPogoWorld } from "./pogo-world";
import { createSimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const PAD_Y = 300;
const HOLD_RIGHT: PogoInputState = {
  jump: true,
  left: false,
  right: true,
};
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };

function config(wallX: number | null): PogoSimulationConfig {
  const terrain = [
    {
      closed: false,
      points: [
        { x: -2000, y: PAD_Y },
        { x: 2000, y: PAD_Y },
      ],
    },
  ];
  if (wallX !== null) {
    terrain.push({
      closed: false,
      points: [
        { x: wallX, y: 150 },
        { x: wallX, y: 285 },
      ],
    });
  }
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: PAD_Y },
    stageBounds: STAGE_BOUNDS,
    terrain,
  };
}

beforeAll(async () => {
  await loadPhysics();
});

describe("S3 c_rotate 壁接触時の回転巻き戻し", () => {
  it("S3 c_rotate 壁へ回転がぶつかると前ステップの角度へ戻る", async () => {
    const cfg = config(209);
    const api = await loadPhysics();
    const rig = createPogoWorld(api, cfg);
    const state = createSimulationState();
    try {
      let previousAngle = rig.torsoPose().angleRad;
      let reverted = false;
      let angularDegPerSecWhenPinned = Number.NaN;
      let sawOuch = false;
      let maxAngle = Number.NEGATIVE_INFINITY;
      for (let step = 0; step < 10; step += 1) {
        stepPogo(rig, cfg, state, HOLD_RIGHT, defaultTunables());
        const angle = rig.torsoPose().angleRad;
        if (
          Math.abs(angle - previousAngle) < 1e-6 &&
          step > 0 &&
          maxAngle > 0.005
        ) {
          reverted = true;
          angularDegPerSecWhenPinned = state.appliedAngularDegPerSec;
        }
        previousAngle = angle;
        maxAngle = Math.max(maxAngle, angle);
        if (state.ouchFlashRemainingMs > 0) {
          sawOuch = true;
        }
      }
      expect(sawOuch).toBe(false);
      expect(reverted).toBe(true);
      expect(angularDegPerSecWhenPinned).toBe(0);
      expect(maxAngle).toBeGreaterThan(0.005);
      expect(maxAngle).toBeLessThan((3 * Math.PI) / 180);
    } finally {
      rig.destroy();
    }
  });

  it("S3 c_rotate 壁がなければ同じ回転入力で角度が進む", async () => {
    const cfg = config(null);
    const api = await loadPhysics();
    const rig = createPogoWorld(api, cfg);
    const state = createSimulationState();
    try {
      for (let step = 0; step < 10; step += 1) {
        stepPogo(rig, cfg, state, HOLD_RIGHT, defaultTunables());
      }
      expect(rig.torsoPose().angleRad).toBeGreaterThan((10 * Math.PI) / 180);
      expect(state.ouchFlashRemainingMs).toBe(0);
    } finally {
      rig.destroy();
    }
  });
});
