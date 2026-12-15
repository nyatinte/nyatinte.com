import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_MS,
  GROUND_CONTACT_BASE_MS,
  GROUND_CONTACT_MAX_MS,
} from "./constants";
import type { Point2D } from "./coords";
import { loadRapier } from "./rapier-load";
import { createPogoSimulation } from "./simulate";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSimulationConfig,
} from "./simulate-types";

const PAD_Y = 300;
const SPAWN = { x: 200, y: PAD_Y };
const NONE: PogoInputState = { jump: false, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 80, minY: -2500 };

function config(spawn = SPAWN): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: 0, y: PAD_Y },
          { x: 600, y: PAD_Y },
        ] as Array<Point2D>,
      },
    ],
  };
}

function firstContactMs(sim: PogoSimulation): number {
  let sawGround = false;
  let contactMs = 0;
  for (let step = 0; step < 2000; step += 1) {
    const snapshot = sim.step(FIXED_STEP_MS, NONE);
    if (snapshot.grounded) {
      sawGround = true;
      contactMs += FIXED_STEP_MS;
      continue;
    }
    if (sawGround && contactMs > 0) {
      return contactMs;
    }
  }
  return Number.NaN;
}

beforeAll(async () => {
  await loadRapier();
});

describe("flat-ground contact time", () => {
  it("stays in contact for about the base window without impact speed", async () => {
    const sim = await createPogoSimulation(config());
    try {
      expect(firstContactMs(sim)).toBeCloseTo(GROUND_CONTACT_BASE_MS, -1);
    } finally {
      sim.destroy();
    }
  });

  it("follows the tuned base window", async () => {
    const sim = await createPogoSimulation(config());
    sim.setTune({ groundContactBaseMs: 120 });
    try {
      expect(firstContactMs(sim)).toBeCloseTo(120, -1);
    } finally {
      sim.destroy();
    }
  });

  it("extends the contact toward the maximum after a deeper fall", async () => {
    const shallow = await createPogoSimulation(
      config({ x: SPAWN.x, y: PAD_Y - 300 }),
    );
    const deep = await createPogoSimulation(
      config({ x: SPAWN.x, y: PAD_Y - 1600 }),
    );
    try {
      const shallowMs = firstContactMs(shallow);
      const deepMs = firstContactMs(deep);
      expect(deepMs).toBeGreaterThan(shallowMs);
      expect(shallowMs).toBeGreaterThanOrEqual(GROUND_CONTACT_BASE_MS);
      expect(deepMs).toBeLessThanOrEqual(GROUND_CONTACT_MAX_MS + FIXED_STEP_MS);
    } finally {
      shallow.destroy();
      deep.destroy();
    }
  });
});
