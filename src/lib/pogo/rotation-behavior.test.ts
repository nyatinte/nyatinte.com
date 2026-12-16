import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_MS,
  ROTATION_MAX_DEG_PER_SEC,
  TIP_ALIGN_MAX_ANGLE_DEG,
} from "./constants";
import { loadRapier } from "./rapier-load";
import { createPogoSimulation } from "./simulate";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSimulationConfig,
} from "./simulate-types";

const PAD_Y = 300;
const SPAWN = { x: 200, y: PAD_Y };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInputState = { jump: true, left: false, right: true };
const HOLD_LEFT: PogoInputState = { jump: true, left: true, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 80, minY: -4000 };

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

function timeTo285Ms(sim: PogoSimulation): number {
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

describe("R6 回転慣性 平地保持ホップ", () => {
  it("R6 回転慣性 平地保持ホップが285度を15%以上の余裕で完了する", async () => {
    expect(ROTATION_MAX_DEG_PER_SEC).toBeGreaterThanOrEqual(120);
    expect(ROTATION_MAX_DEG_PER_SEC).toBeLessThanOrEqual(300);
    const cycle = await chargedCycleMs();
    const sim = await createPogoSimulation(config());
    try {
      const currentMs = timeTo285Ms(sim);
      expect(currentMs).toBeLessThanOrEqual(cycle.totalMs * 0.85);
    } finally {
      sim.destroy();
    }
  });
});

async function recoverFromBonk(bonkInput: PogoInputState): Promise<void> {
  const sim = await createPogoSimulation(config());
  try {
    let bonked = false;
    let flatAtMs = Number.NaN;
    let flatAngleRad = 0;
    let prevOuch = false;
    for (let step = 0; step < 300; step += 1) {
      const snapshot = sim.step(FIXED_STEP_MS, bonkInput);
      if (snapshot.ouch && !prevOuch) {
        bonked = true;
      }
      if (
        bonked &&
        !snapshot.ouch &&
        !snapshot.grounded &&
        Math.abs(Math.abs(snapshot.body.angleRad) - Math.PI / 2) < 0.02
      ) {
        flatAtMs = (step + 1) * FIXED_STEP_MS;
        flatAngleRad = snapshot.body.angleRad;
        break;
      }
      prevOuch = snapshot.ouch;
    }
    expect(Number.isFinite(flatAtMs)).toBe(true);

    const recoveryInput = flatAngleRad > 0 ? HOLD_LEFT : HOLD_RIGHT;
    let wasGrounded = false;
    let ouchSeen = false;
    let uprightMs = Number.NaN;
    let hopMs = Number.NaN;
    let hopAngleRad = Number.NaN;
    for (let step = 0; step < 240; step += 1) {
      const snapshot = sim.step(FIXED_STEP_MS, recoveryInput);
      const elapsedMs = (step + 1) * FIXED_STEP_MS;
      if (snapshot.ouch) {
        ouchSeen = true;
      }
      if (Number.isNaN(uprightMs) && Math.abs(snapshot.body.angleRad) <= 0.1) {
        uprightMs = elapsedMs;
      }
      if (!snapshot.grounded && wasGrounded && !snapshot.ouch) {
        hopMs = elapsedMs;
        hopAngleRad = snapshot.body.angleRad;
        break;
      }
      wasGrounded = snapshot.grounded;
    }
    expect(ouchSeen).toBe(false);
    expect(uprightMs).toBeLessThanOrEqual(1000);
    expect(hopMs).toBeLessThanOrEqual(1500);
    expect(Math.abs((hopAngleRad * 180) / Math.PI)).toBeLessThanOrEqual(
      TIP_ALIGN_MAX_ANGLE_DEG,
    );
  } finally {
    sim.destroy();
  }
}

describe("R7 ボンク 平地からの復帰", () => {
  it("R7 ボンク 倒れた後も回転キーを保持して1秒以内に起き上がり直後に再ホップする", async () => {
    await recoverFromBonk(HOLD_RIGHT);
    await recoverFromBonk(HOLD_LEFT);
  });
});
