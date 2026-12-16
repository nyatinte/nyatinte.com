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
const HOLD: PogoInputState = { jump: true, left: false, right: false };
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

function firstContactMs(
  sim: PogoSimulation,
  input: PogoInputState = NONE,
): number {
  let sawGround = false;
  let contactMs = 0;
  for (let step = 0; step < 2000; step += 1) {
    const snapshot = sim.step(FIXED_STEP_MS, input);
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

describe("R5 接地圧縮フェーズ 実シミュレーション", () => {
  it("R5 接地圧縮フェーズ 無保持の平地は300ms", async () => {
    const sim = await createPogoSimulation(config());
    try {
      const contactMs = firstContactMs(sim, NONE);
      expect(Math.abs(contactMs - GROUND_CONTACT_BASE_MS)).toBeLessThanOrEqual(
        FIXED_STEP_MS,
      );
    } finally {
      sim.destroy();
    }
  });

  it("R5 接地圧縮フェーズ 保持した平地も300msから延長しない", async () => {
    const sim = await createPogoSimulation(config());
    try {
      const contactMs = firstContactMs(sim, HOLD);
      expect(
        Math.abs(contactMs - GROUND_CONTACT_BASE_MS),
        `contact=${contactMs}ms`,
      ).toBeLessThanOrEqual(FIXED_STEP_MS);
    } finally {
      sim.destroy();
    }
  });

  it("R5 接地圧縮フェーズ 保持したままでも自動で繰り返しバウンスする", async () => {
    const sim = await createPogoSimulation(config());
    try {
      const contacts: Array<number> = [];
      let runSteps = 0;
      for (let step = 0; step < 2400; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, HOLD);
        if (snapshot.grounded) {
          runSteps += 1;
        } else if (runSteps > 0) {
          contacts.push(runSteps * FIXED_STEP_MS);
          runSteps = 0;
        }
      }
      expect(
        contacts.length,
        `contacts=${contacts.join(",")}`,
      ).toBeGreaterThanOrEqual(3);
      for (const contactMs of contacts) {
        expect(contactMs).toBeLessThanOrEqual(
          GROUND_CONTACT_MAX_MS + FIXED_STEP_MS,
        );
      }
    } finally {
      sim.destroy();
    }
  });

  it("R5 接地圧縮フェーズ 深い落下ほど長く上限600msに収まる", async () => {
    const shallow = await createPogoSimulation(
      config({ x: SPAWN.x, y: PAD_Y - 300 }),
    );
    const deep = await createPogoSimulation(
      config({ x: SPAWN.x, y: PAD_Y - 1600 }),
    );
    try {
      const shallowMs = firstContactMs(shallow, HOLD);
      const deepMs = firstContactMs(deep, HOLD);
      expect(deepMs).toBeGreaterThan(shallowMs);
      expect(shallowMs).toBeGreaterThanOrEqual(GROUND_CONTACT_BASE_MS);
      expect(deepMs).toBeLessThanOrEqual(GROUND_CONTACT_MAX_MS + FIXED_STEP_MS);
      expect(GROUND_CONTACT_MAX_MS).toBe(600);
    } finally {
      shallow.destroy();
      deep.destroy();
    }
  });
});
