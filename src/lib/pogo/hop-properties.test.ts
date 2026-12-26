import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  FIXED_STEP_MS,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TIP_RADIUS,
  UNCHARGED_APEX_PX,
} from "./constants";
import type { Point2D } from "./coords";
import { loadPhysics } from "./physics-load";
import { createPogoSimulation } from "./simulate";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSimulationConfig,
} from "./simulate-types";

const PAD_Y = 300;
const PAD_BODY_Y = PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 0, minY: -2500 };

const SPAWN_MIN_X = 100;
const SPAWN_MAX_X = 300;
const MAX_DROP_PX = 2000;
const MAX_COMPRESSION_TUNE_PX = 2000;

const CONVERGENCE_SEED = 0x51_a7_c0_de;
const CONVERGENCE_CASES = 16;
const CONVERGENCE_HOPS = 24;
const SETTLED_TAIL_COUNT = 4;

const CLEARANCE_SEED = 0x9e_37_79_b9;
const CLEARANCE_CASES = 16;
const CLEARANCE_STEPS = 1200;

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function randomInRange(next: () => number, min: number, max: number): number {
  return min + next() * (max - min);
}

function flatPad(): Array<Point2D> {
  return [
    { x: 0, y: PAD_Y },
    { x: 400, y: PAD_Y },
  ];
}

function config(spawn: Point2D): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: [{ closed: false, points: flatPad() }],
  };
}

function collectHops(
  sim: PogoSimulation,
  dtMs: number,
  input: PogoInputState,
  count: number,
  groundBodyY: number,
): Array<number> {
  const apexes: Array<number> = [];
  let wasGrounded = true;
  let minY = Number.POSITIVE_INFINITY;
  for (let step = 0; step < 16_000 && apexes.length < count; step += 1) {
    const snapshot = sim.step(dtMs, input);
    if (snapshot.grounded) {
      if (!wasGrounded) {
        apexes.push(groundBodyY - minY);
        minY = Number.POSITIVE_INFINITY;
      }
      wasGrounded = true;
      continue;
    }
    minY = Math.min(minY, snapshot.body.y);
    wasGrounded = false;
  }
  return apexes;
}

function spread(values: ReadonlyArray<number>): number {
  return Math.max(...values) - Math.min(...values);
}

function expectUnchargedFloor(hops: Array<number>): void {
  expect(spread(hops)).toBeLessThan(3);
  for (const apexPx of hops) {
    expect(apexPx).toBeCloseTo(UNCHARGED_APEX_PX, -1);
  }
}

function maxTorsoBottomY(
  sim: PogoSimulation,
  input: PogoInputState,
  steps: number,
): number {
  let maxBottom = Number.NEGATIVE_INFINITY;
  for (let step = 0; step < steps; step += 1) {
    const snapshot = sim.step(FIXED_STEP_MS, input);
    const bottom =
      snapshot.body.y +
      (PLAYER_HEIGHT / 2) * Math.abs(Math.cos(snapshot.body.angleRad)) +
      (PLAYER_WIDTH / 2) * Math.abs(Math.sin(snapshot.body.angleRad));
    maxBottom = Math.max(maxBottom, bottom);
  }
  return maxBottom;
}

beforeAll(async () => {
  await loadPhysics();
});

describe("R3 非線形ブースト数式 uncharged hop convergence", () => {
  it("R3 非線形ブースト数式 converges to the uncharged floor from varied drop heights and pad positions", async () => {
    const next = createPrng(CONVERGENCE_SEED);
    for (let i = 0; i < CONVERGENCE_CASES; i += 1) {
      const dropPx = i === 0 ? 0 : randomInRange(next, 0, MAX_DROP_PX);
      const spawnX = randomInRange(next, SPAWN_MIN_X, SPAWN_MAX_X);
      const sim = await createPogoSimulation(
        config({ x: spawnX, y: PAD_Y - dropPx }),
      );
      try {
        const hops = collectHops(
          sim,
          FIXED_STEP_MS,
          NONE,
          CONVERGENCE_HOPS,
          PAD_BODY_Y,
        );
        expect(hops).toHaveLength(CONVERGENCE_HOPS);
        const afterDrop = dropPx > 0 ? hops.slice(1) : hops;
        expectUnchargedFloor(afterDrop.slice(-SETTLED_TAIL_COUNT));
      } finally {
        sim.destroy();
      }
    }
  });
});

describe("R5 接地圧縮フェーズ torso clearance under compression", () => {
  it("R5 接地圧縮フェーズ never sinks the torso below the pad across varied drops, compressions, and inputs", async () => {
    const next = createPrng(CLEARANCE_SEED);
    for (let i = 0; i < CLEARANCE_CASES; i += 1) {
      const dropPx = randomInRange(next, 0, MAX_DROP_PX);
      const spawnX = randomInRange(next, SPAWN_MIN_X, SPAWN_MAX_X);
      const input = next() < 0.5 ? NONE : HOLD;
      const unchargedCompressionPx = randomInRange(
        next,
        0,
        MAX_COMPRESSION_TUNE_PX,
      );
      const chargedCompressionPx = randomInRange(
        next,
        0,
        MAX_COMPRESSION_TUNE_PX,
      );
      const boostCompressionPx = randomInRange(
        next,
        0,
        MAX_COMPRESSION_TUNE_PX,
      );
      const sim = await createPogoSimulation(
        config({ x: spawnX, y: PAD_Y - dropPx }),
      );
      try {
        sim.setTune({
          boostCompressionPx,
          chargedCompressionPx,
          unchargedCompressionPx,
        });
        expect(
          maxTorsoBottomY(sim, input, CLEARANCE_STEPS),
        ).toBeLessThanOrEqual(PAD_Y + 0.1);
      } finally {
        sim.destroy();
      }
    }
  });
});
