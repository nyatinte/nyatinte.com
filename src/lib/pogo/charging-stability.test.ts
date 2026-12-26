import { beforeAll, describe, expect, it } from "vite-plus/test";
import { FIXED_STEP_MS } from "./constants";
import { loadPhysics } from "./physics-load";
import { createPogoSimulation } from "./simulate";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";

const PAD_Y = 300;
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInputState = { jump: true, left: false, right: true };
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

beforeAll(async () => {
  await loadPhysics();
});

describe("接地チャージ中の角度安定性", () => {
  it("下り坂では入力なしでも頭が自然に低い側へ傾く", async () => {
    const tan = Math.tan(Math.PI / 6);
    const yAt = (x: number) => 300 - x * tan;
    const sim = await createPogoSimulation({
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: yAt(200) },
      stageBounds: STAGE_BOUNDS,
      terrain: [
        {
          closed: false,
          points: [
            { x: -3000, y: yAt(-3000) },
            { x: 3000, y: yAt(3000) },
          ],
        },
      ],
    });
    try {
      let minAngleDeg = 0;
      for (let step = 0; step < 60; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, {
          jump: false,
          left: false,
          right: false,
        });
        if (snapshot.grounded) {
          minAngleDeg = Math.min(
            minAngleDeg,
            signedAngleDeg(snapshot.body.angleRad),
          );
        }
      }
      expect(minAngleDeg).toBeLessThan(-10);
    } finally {
      sim.destroy();
    }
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
      const tiltSteps = 9;
      for (let step = 0; step < 300; step += 1) {
        const input = step < tiltSteps ? HOLD_RIGHT : HOLD;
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
