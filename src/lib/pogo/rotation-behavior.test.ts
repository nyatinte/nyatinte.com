import { beforeAll, describe, expect, it } from "vite-plus/test";
import { FIXED_STEP_MS } from "./constants";
import { loadRapier } from "./rapier-load";
import { createPogoSimulation } from "./simulate";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSimulationConfig,
} from "./simulate-types";
import type { PogoTuneOverrides } from "./tune";

const PAD_Y = 300;
const SPAWN = { x: 200, y: PAD_Y };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInputState = { jump: true, left: false, right: true };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 80, minY: -4000 };
const OLD_FAST_TUNE: PogoTuneOverrides = {
  rotationAccelDegPerSec2: 4800,
  rotationMaxDegPerSec: 480,
};

function config(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: SPAWN,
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

function chargedCycleMs(): Promise<{ contactMs: number; totalMs: number }> {
  return createPogoSimulation(config()).then((sim) => {
    try {
      let prev = true;
      let landings = 0;
      let contactStart = 0;
      let takeoff = 0;
      for (let step = 0; step < 600; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, HOLD);
        if (snapshot.grounded && !prev) {
          landings += 1;
          if (landings === 2) {
            contactStart = (step + 1) * FIXED_STEP_MS;
          }
          if (landings === 3) {
            return {
              contactMs: takeoff - contactStart,
              totalMs: (step + 1) * FIXED_STEP_MS - contactStart,
            };
          }
        } else if (!snapshot.grounded && prev && landings === 2) {
          takeoff = (step + 1) * FIXED_STEP_MS;
        }
        prev = snapshot.grounded;
      }
      throw new Error("charged hop did not complete");
    } finally {
      sim.destroy();
    }
  });
}

function angleDeltaDeg(fromRad: number, toRad: number): number {
  let delta = toRad - fromRad;
  while (delta > Math.PI) {
    delta -= 2 * Math.PI;
  }
  while (delta < -Math.PI) {
    delta += 2 * Math.PI;
  }
  return (delta * 180) / Math.PI;
}

function timeTo285Ms(
  sim: PogoSimulation,
  overrides?: PogoTuneOverrides,
): number {
  if (overrides) {
    sim.setTune(overrides);
  }
  let prev = true;
  let landings = 0;
  let rotating = false;
  let startMs = 0;
  let prevAngle = 0;
  let accumulatedDeg = 0;
  for (let step = 0; step < 600; step += 1) {
    const input = rotating ? HOLD_RIGHT : HOLD;
    const snapshot = sim.step(FIXED_STEP_MS, input);
    if (snapshot.grounded && !prev) {
      landings += 1;
      if (landings === 2) {
        rotating = true;
        startMs = (step + 1) * FIXED_STEP_MS;
        prevAngle = snapshot.body.angleRad;
        accumulatedDeg = 0;
      }
    }
    if (rotating) {
      accumulatedDeg += angleDeltaDeg(prevAngle, snapshot.body.angleRad);
      prevAngle = snapshot.body.angleRad;
      if (Math.abs(accumulatedDeg) >= 285) {
        return (step + 1) * FIXED_STEP_MS - startMs;
      }
    }
    prev = snapshot.grounded;
  }
  return Number.NaN;
}

beforeAll(async () => {
  await loadRapier();
});

describe("charged flat-ground hop rotation", () => {
  it("reaches 285 degrees with at least 15 percent time margin and is slower than before", async () => {
    const cycle = await chargedCycleMs();
    const fastSim = await createPogoSimulation(config());
    const sim = await createPogoSimulation(config());
    try {
      const fastMs = timeTo285Ms(fastSim, OLD_FAST_TUNE);
      const currentMs = timeTo285Ms(sim);
      expect(currentMs).toBeLessThanOrEqual(cycle.totalMs * 0.85);
      expect(currentMs).toBeGreaterThan(fastMs);
    } finally {
      fastSim.destroy();
      sim.destroy();
    }
  });
});
