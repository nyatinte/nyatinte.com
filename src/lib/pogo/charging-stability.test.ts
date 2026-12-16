import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_MS,
  FIXED_STEP_SEC,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
} from "./constants";
import { loadRapier } from "./rapier-load";
import { createPogoSimulation } from "./simulate";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";

const PAD_Y = 300;
const RECOVERY_MAX_DEG_PER_SEC = 200;
const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInputState = { jump: true, left: false, right: true };
const HOLD_LEFT: PogoInputState = { jump: true, left: true, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 1980, minX: -4000, minY: -4000 };

function flatConfig(spawnY = PAD_Y): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 0, y: spawnY },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -3000, y: PAD_Y },
          { x: 3000, y: PAD_Y },
        ],
      },
    ],
  };
}

function signedAngleDeg(angleRad: number): number {
  const deg = (angleRad * 180) / Math.PI;
  const wrapped = ((deg % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

async function verifyBonkRecoveryStability(
  bonkInput: PogoInputState,
): Promise<void> {
  const sim = await createPogoSimulation(flatConfig());
  try {
    let bonked = false;
    let knockedFlat = false;
    let released = false;
    let settledFlatSteps = 0;
    let flatAngleRad = Number.NaN;
    let previousAngleDeg = 0;
    for (let step = 0; step < 1200; step += 1) {
      if (!released && Math.abs(previousAngleDeg) >= 85) {
        released = true;
      }
      const snapshot = sim.step(FIXED_STEP_MS, released ? NONE : bonkInput);
      const angleDeg = signedAngleDeg(snapshot.body.angleRad);
      previousAngleDeg = angleDeg;
      if (snapshot.ouch) {
        bonked = true;
      }
      if (bonked && Math.abs(angleDeg) > 75 && Math.abs(angleDeg) < 110) {
        knockedFlat = true;
      }
      if (
        knockedFlat &&
        !snapshot.ouch &&
        !snapshot.grounded &&
        Math.abs(angleDeg) > 70 &&
        Math.abs(angleDeg) < 110
      ) {
        settledFlatSteps += 1;
        if (settledFlatSteps >= 40) {
          flatAngleRad = snapshot.body.angleRad;
          break;
        }
      } else {
        settledFlatSteps = 0;
      }
    }
    expect(Number.isFinite(flatAngleRad)).toBe(true);

    let reachedUpright = false;
    let prevGrounded = false;
    let angleDeg = signedAngleDeg(flatAngleRad);
    let omegaDegPerSec = 0;
    for (let step = 0; step < 900; step += 1) {
      const coastDeg =
        (omegaDegPerSec * Math.abs(omegaDegPerSec)) /
        (2 * ROTATION_RELEASE_DECEL_DEG_PER_SEC2);
      const projectedDeg = angleDeg + coastDeg;
      if (Math.abs(projectedDeg) < 10 && Math.abs(omegaDegPerSec) < 30) {
        reachedUpright = true;
        break;
      }
      const wantDir =
        Math.abs(projectedDeg) < 10 ? 0 : projectedDeg > 0 ? -1 : 1;
      const tooFast = wantDir * omegaDegPerSec > RECOVERY_MAX_DEG_PER_SEC;
      const input =
        wantDir === 0 || tooFast ? HOLD : wantDir > 0 ? HOLD_RIGHT : HOLD_LEFT;
      const snapshot = sim.step(FIXED_STEP_MS, input);
      prevGrounded = snapshot.grounded;
      const nextDeg = signedAngleDeg(snapshot.body.angleRad);
      omegaDegPerSec = (nextDeg - angleDeg) / FIXED_STEP_SEC;
      angleDeg = nextDeg;
    }
    expect(reachedUpright).toBe(true);

    let postOuch = false;
    let maxAbsAngleDeg = 0;
    let launches = 0;
    for (let step = 0; step < 360; step += 1) {
      const snapshot = sim.step(FIXED_STEP_MS, HOLD);
      if (snapshot.ouch) {
        postOuch = true;
      }
      maxAbsAngleDeg = Math.max(
        maxAbsAngleDeg,
        Math.abs(signedAngleDeg(snapshot.body.angleRad)),
      );
      if (!snapshot.grounded && prevGrounded) {
        launches += 1;
      }
      prevGrounded = snapshot.grounded;
    }
    expect(postOuch).toBe(false);
    expect(maxAbsAngleDeg).toBeLessThan(25);
    expect(launches).toBeGreaterThanOrEqual(2);
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadRapier();
});

describe("接地チャージ中の角度安定性", () => {
  it("平地ボンク後に惰性込みで直立に収まるよう回転キーを離すとオウチなしで3秒以上直立ホップを続ける", async () => {
    await verifyBonkRecoveryStability(HOLD_RIGHT);
    await verifyBonkRecoveryStability(HOLD_LEFT);
  });

  it("約20度傾いた着地で回転入力なしでも倒れず次の離陸まで角度を保つ", async () => {
    const sim = await createPogoSimulation(flatConfig(PAD_Y - 250));
    try {
      let prevGrounded = false;
      let groundedCount = 0;
      let touchdownAngleDeg = Number.NaN;
      let chargingStartAngleDeg = Number.NaN;
      let launchAngleDeg = Number.NaN;
      let sawOuch = false;
      for (let step = 0; step < 300; step += 1) {
        const input = step < 8 ? HOLD_RIGHT : HOLD;
        const snapshot = sim.step(FIXED_STEP_MS, input);
        if (snapshot.ouch) {
          sawOuch = true;
        }
        if (snapshot.grounded) {
          groundedCount += 1;
          if (groundedCount === 1) {
            touchdownAngleDeg = signedAngleDeg(snapshot.body.angleRad);
          } else if (groundedCount === 2) {
            chargingStartAngleDeg = signedAngleDeg(snapshot.body.angleRad);
          }
        }
        if (
          prevGrounded &&
          !snapshot.grounded &&
          !Number.isNaN(touchdownAngleDeg)
        ) {
          launchAngleDeg = signedAngleDeg(snapshot.body.angleRad);
          break;
        }
        prevGrounded = snapshot.grounded;
      }
      expect(sawOuch).toBe(false);
      expect(touchdownAngleDeg).toBeGreaterThanOrEqual(18);
      expect(touchdownAngleDeg).toBeLessThanOrEqual(22);
      expect(Number.isFinite(chargingStartAngleDeg)).toBe(true);
      expect(Number.isFinite(launchAngleDeg)).toBe(true);
      expect(Math.abs(launchAngleDeg - 20)).toBeLessThan(3);
      expect(Math.abs(launchAngleDeg - chargingStartAngleDeg)).toBeLessThan(
        0.5,
      );
    } finally {
      sim.destroy();
    }
  });
});
