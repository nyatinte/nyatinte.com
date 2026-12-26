import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  AIR_DRAG_Y_PER_SEC,
  CHARGED_APEX_PX,
  FIXED_STEP_MS,
  GRAVITY_PX_PER_SEC2,
  GROUND_CONTACT_BASE_MS,
  GROUND_CONTACT_MAX_MS,
  UNCHARGED_APEX_PX,
} from "./constants";
import type { Point2D } from "./coords";
import { apexSpeedPxPerSec } from "./launch";
import { loadPhysics } from "./physics-load";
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

function firstCycleMs(sim: PogoSimulation, input: PogoInputState): number {
  let prevGrounded = sim.step(0, input).grounded;
  let started = false;
  let tookOff = false;
  let elapsedMs = 0;
  for (let step = 0; step < 2000; step += 1) {
    const snapshot = sim.step(FIXED_STEP_MS, input);
    if (!started && snapshot.grounded) {
      started = true;
      elapsedMs = FIXED_STEP_MS;
    } else if (started) {
      elapsedMs += FIXED_STEP_MS;
    }
    if (started && !snapshot.grounded) {
      tookOff = true;
    }
    if (tookOff && !prevGrounded && snapshot.grounded) {
      return elapsedMs - FIXED_STEP_MS;
    }
    prevGrounded = snapshot.grounded;
  }
  return Number.NaN;
}

function expectedCycleMs(apexPx: number): number {
  const v0 = apexSpeedPxPerSec(apexPx);
  const k = AIR_DRAG_Y_PER_SEC;
  const g = GRAVITY_PX_PER_SEC2;
  const ascentSec = Math.log(1 + (k * v0) / g) / k;
  const heightPx = v0 / k - (g / (k * k)) * Math.log(1 + (k * v0) / g);
  let low = 0;
  let high = 2;
  const dropAt = (timeSec: number): number =>
    (g / k) * timeSec - (g / (k * k)) * (1 - Math.exp(-k * timeSec));
  while (dropAt(high) < heightPx) {
    high *= 2;
  }
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2;
    if (dropAt(mid) < heightPx) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const descentSec = (low + high) / 2;
  return (ascentSec + descentSec) * 1000 + GROUND_CONTACT_BASE_MS;
}

beforeAll(async () => {
  await loadPhysics();
});

describe("R5 接地圧縮フェーズ 実シミュレーション", () => {
  it("R5 接地圧縮フェーズ 無保持の平地は一定の接地時間になる", async () => {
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

  it("R5 接地圧縮フェーズ 保持した平地も接地時間が延長しない", async () => {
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

  it("R5 接地圧縮フェーズ 深い落下でも接地時間は一定になる", async () => {
    const shallow = await createPogoSimulation(
      config({ x: SPAWN.x, y: PAD_Y - 300 }),
    );
    const deep = await createPogoSimulation(
      config({ x: SPAWN.x, y: PAD_Y - 1600 }),
    );
    try {
      const shallowMs = firstContactMs(shallow, HOLD);
      const deepMs = firstContactMs(deep, HOLD);
      expect(Math.abs(shallowMs - GROUND_CONTACT_BASE_MS)).toBeLessThanOrEqual(
        FIXED_STEP_MS,
      );
      expect(Math.abs(deepMs - GROUND_CONTACT_BASE_MS)).toBeLessThanOrEqual(
        FIXED_STEP_MS,
      );
      expect(Math.abs(deepMs - shallowMs)).toBeLessThanOrEqual(FIXED_STEP_MS);
      expect(GROUND_CONTACT_MAX_MS).toBe(GROUND_CONTACT_BASE_MS);
    } finally {
      shallow.destroy();
      deep.destroy();
    }
  });

  it("平地のバウンス1周期が重力と接地時間の理論値に一致する", async () => {
    const uncharged = await createPogoSimulation(config());
    const charged = await createPogoSimulation(config());
    try {
      const unchargedMs = firstCycleMs(uncharged, NONE);
      const chargedMs = firstCycleMs(charged, HOLD);
      expect(
        Math.abs(unchargedMs - expectedCycleMs(UNCHARGED_APEX_PX)),
      ).toBeLessThanOrEqual(4 * FIXED_STEP_MS);
      expect(
        Math.abs(chargedMs - expectedCycleMs(CHARGED_APEX_PX)),
      ).toBeLessThanOrEqual(4 * FIXED_STEP_MS);
      expect(chargedMs).toBeGreaterThan(unchargedMs);
    } finally {
      uncharged.destroy();
      charged.destroy();
    }
  });
});
