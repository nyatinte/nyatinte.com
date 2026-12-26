import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  AIR_DRAG_Y_PER_SEC,
  BODY_TO_TIP_PX,
  CHARGED_APEX_PX,
  FIXED_STEP_MS,
  GRAVITY_PX_PER_SEC2,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  REPORT_GRAVITY_M_PER_SEC2,
  REPORT_PX_PER_M,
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
const START_PAD_Y = 860;
const SPAWN = { x: 200, y: PAD_Y };
const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 80, minY: -2000 };

const PAD_BODY_Y = PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
const START_BODY_Y = START_PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
function flatPad(): Array<Point2D> {
  return [
    { x: 0, y: PAD_Y },
    { x: 400, y: PAD_Y },
  ];
}
function startPad(): Array<Point2D> {
  return [
    { x: 100, y: START_PAD_Y },
    { x: 360, y: START_PAD_Y },
    { x: 390, y: 770 },
    { x: 650, y: 770 },
    { x: 650, y: 980 },
    { x: 100, y: 980 },
  ];
}

function config(
  terrain: Array<Point2D>,
  spawn: Point2D = SPAWN,
  closed = false,
): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: [{ closed, points: terrain }],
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
  for (let step = 0; step < 12_000 && apexes.length < count; step += 1) {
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

function expectUnchargedFloor(hops: Array<number>): void {
  expect(spread(hops)).toBeLessThan(3);
  for (const apexPx of hops) {
    expect(apexPx).toBeCloseTo(UNCHARGED_APEX_PX, -1);
  }
}

async function leaningTravel(direction: -1 | 1): Promise<number> {
  const sim = await createPogoSimulation(config(flatPad()));
  try {
    let wasGrounded = false;
    let takeoffX = 0;
    for (let step = 0; step < 2400; step += 1) {
      const lean = step < 10 ? direction : 0;
      const input: PogoInputState = {
        jump: true,
        left: lean < 0,
        right: lean > 0,
      };
      let snapshot = sim.step(FIXED_STEP_MS, input);
      if (snapshot.grounded) {
        wasGrounded = true;
        takeoffX = snapshot.body.x;
        continue;
      }
      if (!wasGrounded) {
        continue;
      }
      for (let airStep = 0; airStep < 15; airStep += 1) {
        snapshot = sim.step(FIXED_STEP_MS, NONE);
      }
      return snapshot.body.x - takeoffX;
    }
    return Number.NaN;
  } finally {
    sim.destroy();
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

function spread(values: ReadonlyArray<number>): number {
  return Math.max(...values) - Math.min(...values);
}

async function expectManualRespawnSettles(
  sim: PogoSimulation,
  before: PogoInputState,
  steps: number,
  groundBodyY: number,
): Promise<void> {
  try {
    for (let step = 0; step < steps; step += 1) {
      sim.step(FIXED_STEP_MS, before);
    }
    sim.step(FIXED_STEP_MS, NONE);
    sim.respawn("manual");
    const hops = collectHops(sim, FIXED_STEP_MS, NONE, 6, groundBodyY);
    expect(hops).toHaveLength(6);
    expectUnchargedFloor(hops);
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadPhysics();
});

describe("R3 非線形ブースト数式 hop apex", () => {
  it("R3 非線形ブースト数式 settles at the uncharged floor without hop-to-hop oscillation", async () => {
    const sim = await createPogoSimulation(config(flatPad()));
    try {
      const hops = collectHops(sim, FIXED_STEP_MS, NONE, 6, PAD_BODY_Y);
      expect(hops).toHaveLength(6);
      expectUnchargedFloor(hops);
    } finally {
      sim.destroy();
    }
  });

  it("R3 非線形ブースト数式 matches across 30, 60, 120 and 144 Hz frame times", async () => {
    const all: Array<number> = [];
    for (const hz of [30, 60, 120, 144]) {
      const sim = await createPogoSimulation(config(flatPad()));
      try {
        const hops = collectHops(sim, 1000 / hz, NONE, 6, PAD_BODY_Y).slice(1);
        expect(hops).toHaveLength(5);
        all.push(...hops);
      } finally {
        sim.destroy();
      }
    }
    expectUnchargedFloor(all);
  });

  it("R3 非線形ブースト数式 reaches a higher stable apex when jump is held", async () => {
    const sim = await createPogoSimulation(config(flatPad()));
    try {
      const hops = collectHops(sim, FIXED_STEP_MS, HOLD, 4, PAD_BODY_Y);
      expect(hops).toHaveLength(4);
      expect(spread(hops)).toBeLessThan(3);
      for (const apexPx of hops) {
        expect(apexPx).toBeGreaterThan(UNCHARGED_APEX_PX * 1.3);
        expect(apexPx).toBeCloseTo(CHARGED_APEX_PX, -1);
      }
    } finally {
      sim.destroy();
    }
  });
});

async function hopsAfterDrop(
  dropPx: number,
  input: PogoInputState = HOLD,
): Promise<Array<number>> {
  const sim = await createPogoSimulation(
    config(flatPad(), { x: SPAWN.x, y: PAD_Y - dropPx }),
  );
  try {
    return collectHops(sim, FIXED_STEP_MS, input, 18, PAD_BODY_Y).slice(1);
  } finally {
    sim.destroy();
  }
}

describe("R1 射出角 launch direction", () => {
  it("R1 射出角 carries a held lean into horizontal travel", async () => {
    const right = await leaningTravel(1);
    const left = await leaningTravel(-1);
    expect(right).toBeGreaterThan(20);
    expect(left).toBeLessThan(-20);
  });
});

describe("R3 非線形ブースト数式 落下の引き継ぎ", () => {
  it("R3 非線形ブースト数式 ジャンプを押し続けると深い落下ほど高く跳ぶ", async () => {
    const small = await hopsAfterDrop(200);
    const big = await hopsAfterDrop(800);
    const hard = await hopsAfterDrop(1600);
    expect(small[0]).toBeGreaterThan(UNCHARGED_APEX_PX);
    expect(big[0]).toBeGreaterThan(small[0]);
    expect(hard[0]).toBeGreaterThan(big[0]);
  });

  it("R3 非線形ブースト数式 深い落下の後は通常90BPの床へ収束する", async () => {
    const hops = await hopsAfterDrop(800);
    expect(hops.at(-1)).toBeCloseTo(CHARGED_APEX_PX, -1);
  });

  it("R3 非線形ブースト数式 ジャンプを離すと深い落下でも短いホップになる", async () => {
    const shallow = await hopsAfterDrop(200, NONE);
    const deep = await hopsAfterDrop(1600, NONE);
    expect(shallow[0]).toBeCloseTo(UNCHARGED_APEX_PX, -1);
    expect(deep[0]).toBeCloseTo(UNCHARGED_APEX_PX, -1);
  });
});

describe("R5 接地圧縮フェーズ torso clearance", () => {
  it("R5 接地圧縮フェーズ stays above the pad through a hard landing", async () => {
    for (const input of [NONE, HOLD]) {
      const sim = await createPogoSimulation(
        config(flatPad(), { x: SPAWN.x, y: PAD_Y - 1600 }),
      );
      try {
        expect(maxTorsoBottomY(sim, input, 1200)).toBeLessThanOrEqual(
          PAD_Y + 0.1,
        );
      } finally {
        sim.destroy();
      }
    }
  });

  it("R5 接地圧縮フェーズ stays above the pad at maximum tune compression", async () => {
    const sim = await createPogoSimulation(config(flatPad()));
    sim.setTune({
      boostCompressionPx: 1000,
      chargedCompressionPx: 1000,
      unchargedCompressionPx: 1000,
    });
    try {
      expect(maxTorsoBottomY(sim, HOLD, 900)).toBeLessThanOrEqual(PAD_Y + 0.1);
    } finally {
      sim.destroy();
    }
  });
});

describe("manual respawn", () => {
  it("restarts auto-bounce and settles on a flat pad", async () => {
    await expectManualRespawnSettles(
      await createPogoSimulation(config(flatPad())),
      HOLD,
      40,
      PAD_BODY_Y,
    );
  });

  it("restarts auto-bounce on the production start pad", async () => {
    await expectManualRespawnSettles(
      await createPogoSimulation(
        config(startPad(), { x: 220, y: START_PAD_Y }, true),
      ),
      HOLD,
      40,
      START_BODY_Y,
    );
  });
});

function analyticAirtimeMs(
  apexPx: number,
  gravityPx: number,
  drag: number,
): number {
  const heightAt = (speed: number): number =>
    speed / drag -
    (gravityPx / (drag * drag)) * Math.log(1 + (drag * speed) / gravityPx);
  let low = 0;
  let high = Math.sqrt(2 * gravityPx * apexPx);
  while (heightAt(high) < apexPx) {
    high *= 2;
  }
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2;
    if (heightAt(mid) < apexPx) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const launchSpeed = (low + high) / 2;
  const tUp = Math.log(1 + (drag * launchSpeed) / gravityPx) / drag;
  const dropAt = (timeSec: number): number =>
    (gravityPx / drag) * timeSec -
    (gravityPx / (drag * drag)) * (1 - Math.exp(-drag * timeSec));
  low = 0;
  high = 1;
  while (dropAt(high) < apexPx) {
    high *= 2;
  }
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2;
    if (dropAt(mid) < apexPx) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const tDown = (low + high) / 2;
  return (tUp + tDown) * 1000;
}

describe("R4 スケール重力 空中時間と発射遷移", () => {
  it("R4 スケール重力 フルチャージホップの空中時間が旧重力の解析値の1.25倍以上で発射遷移が滑らか", async () => {
    const sim = await createPogoSimulation(config(flatPad()));
    try {
      const prevGravityPx = REPORT_GRAVITY_M_PER_SEC2 * REPORT_PX_PER_M * 1.5;
      expect(GRAVITY_PX_PER_SEC2).toBeLessThan(prevGravityPx);
      let prev = sim.step(0, HOLD);
      let prevGrounded = prev.grounded;
      let launchStep = -1;
      let launchCount = 0;
      let minY = Number.POSITIVE_INFINITY;
      let lastAirtimeMs = 0;
      let lastApexPx = 0;
      let checkNext = false;
      let done = false;
      for (let step = 0; step < 6000 && !done; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, HOLD);
        const displacement = Math.hypot(
          snapshot.body.x - prev.body.x,
          snapshot.body.y - prev.body.y,
        );
        if (prevGrounded && !snapshot.grounded) {
          launchCount += 1;
          launchStep = step;
          minY = Number.POSITIVE_INFINITY;
          checkNext = true;
          expect(displacement).toBeLessThan(10);
        } else if (checkNext) {
          expect(displacement).toBeLessThan(10);
          checkNext = false;
        }
        if (!snapshot.grounded && launchStep >= 0) {
          minY = Math.min(minY, snapshot.body.y);
        }
        if (!prevGrounded && snapshot.grounded && launchStep >= 0) {
          if (launchCount === 2) {
            lastAirtimeMs = (step - launchStep) * FIXED_STEP_MS;
            lastApexPx = PAD_BODY_Y - minY;
            done = true;
          }
          launchStep = -1;
        }
        prev = snapshot;
        prevGrounded = snapshot.grounded;
      }
      expect(launchCount).toBe(2);
      expect(lastAirtimeMs).toBeGreaterThan(0);
      const prevAirtimeMs = analyticAirtimeMs(
        lastApexPx,
        prevGravityPx,
        AIR_DRAG_Y_PER_SEC,
      );
      expect(
        lastAirtimeMs,
        `apex=${lastApexPx} airtime=${lastAirtimeMs} prev=${prevAirtimeMs}`,
      ).toBeGreaterThanOrEqual(prevAirtimeMs * 1.25);
    } finally {
      sim.destroy();
    }
  });
});
