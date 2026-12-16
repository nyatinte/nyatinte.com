import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_MS,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
} from "./constants";
import { loadRapier } from "./rapier-load";
import { createPogoSimulation } from "./simulate";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSimulationConfig,
  PogoSnapshot,
} from "./simulate-types";

const PAD_Y = 300;
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };

function flatConfig(spawnY = PAD_Y): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: spawnY },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -20_000, y: PAD_Y },
          { x: 20_000, y: PAD_Y },
        ],
      },
    ],
  };
}

function createAngleTracker(initialRad: number) {
  return { prevWrappedRad: initialRad, unwrappedRad: initialRad };
}

function updateAngleDeg(
  tracker: { prevWrappedRad: number; unwrappedRad: number },
  wrappedRad: number,
): number {
  const rawDelta = wrappedRad - tracker.prevWrappedRad;
  const delta = Math.atan2(Math.sin(rawDelta), Math.cos(rawDelta));
  tracker.unwrappedRad += delta;
  tracker.prevWrappedRad = wrappedRad;
  return (tracker.unwrappedRad * 180) / Math.PI;
}

function steerInput(
  angleDeg: number,
  targetDeg: number,
  omegaDegPerSec: number,
): PogoInputState {
  const projected =
    angleDeg +
    (omegaDegPerSec * Math.abs(omegaDegPerSec)) /
      (2 * ROTATION_RELEASE_DECEL_DEG_PER_SEC2);
  const error = projected - targetDeg;
  if (Math.abs(error) <= 2 && Math.abs(omegaDegPerSec) <= 60) {
    return HOLD;
  }
  return error > 0
    ? { jump: true, left: true, right: false }
    : { jump: true, left: false, right: true };
}

async function withSim(
  config: PogoSimulationConfig,
  run: (sim: PogoSimulation) => void,
): Promise<void> {
  const sim = await createPogoSimulation(config);
  try {
    run(sim);
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadRapier();
});

describe("S4 ブースト離陸カウント", () => {
  it("通常ジャンプと無チャージホップでは boostLaunchCount が増えない", async () => {
    await withSim(flatConfig(), (sim) => {
      let launches = 0;
      let prevGrounded = sim.step(0, HOLD).grounded;
      for (let step = 0; step < 600; step += 1) {
        const input =
          step < 300 ? HOLD : { jump: false, left: false, right: false };
        const snapshot = sim.step(FIXED_STEP_MS, input);
        if (prevGrounded && !snapshot.grounded) {
          launches += 1;
        }
        expect(snapshot.boostLaunchCount).toBe(0);
        prevGrounded = snapshot.grounded;
      }
      expect(launches).toBeGreaterThanOrEqual(2);
    });
  });

  it("285度回転チャージ中の待機では増えずブースト離陸時だけ1増え2回目で2になる", async () => {
    await withSim(flatConfig(), (sim) => {
      const first = sim.step(0, HOLD);
      const tracker = createAngleTracker(first.body.angleRad);
      let prevGrounded = first.grounded;
      let prevReady = first.boostReady;
      let prevCount = first.boostLaunchCount;
      let sawReadyWhileCharging = false;
      let flightIndex = 0;
      let omegaEstDegPerSec = 0;
      let prevAngleDeg = (first.body.angleRad * 180) / Math.PI;
      let lastSnapshot: PogoSnapshot = first;

      for (let step = 0; step < 2400; step += 1) {
        let input = HOLD;
        if (!prevGrounded && flightIndex > 0) {
          input = steerInput(
            (tracker.unwrappedRad * 180) / Math.PI,
            360 * flightIndex,
            omegaEstDegPerSec,
          );
        }
        const snapshot = sim.step(FIXED_STEP_MS, input);
        const angleDeg = updateAngleDeg(tracker, snapshot.body.angleRad);
        omegaEstDegPerSec = (angleDeg - prevAngleDeg) / (FIXED_STEP_MS / 1000);
        prevAngleDeg = angleDeg;

        if (snapshot.grounded && snapshot.boostReady) {
          sawReadyWhileCharging = true;
          expect(snapshot.boostLaunchCount).toBe(prevCount);
        }
        if (prevGrounded && !snapshot.grounded) {
          flightIndex += 1;
          if (prevReady) {
            expect(snapshot.boostLaunchCount).toBe(prevCount + 1);
            expect(snapshot.boostReady).toBe(false);
          } else {
            expect(snapshot.boostLaunchCount).toBe(prevCount);
          }
        }
        prevGrounded = snapshot.grounded;
        prevReady = snapshot.boostReady;
        prevCount = snapshot.boostLaunchCount;
        lastSnapshot = snapshot;
        if (snapshot.boostLaunchCount >= 2) {
          break;
        }
      }

      expect(sawReadyWhileCharging).toBe(true);
      expect(lastSnapshot.boostLaunchCount).toBe(2);
    });
  });

  it("285度発動後にボンクしても boostLaunchCount は増えない", async () => {
    await withSim(flatConfig(PAD_Y - 500), (sim) => {
      let sawReady = false;
      let sawOuchAfterReady = false;
      for (let step = 0; step < 300; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, {
          jump: true,
          left: false,
          right: true,
        });
        if (snapshot.boostReady) {
          sawReady = true;
        }
        if (sawReady && snapshot.ouch) {
          sawOuchAfterReady = true;
          expect(snapshot.boostReady).toBe(false);
        }
        expect(snapshot.boostLaunchCount).toBe(0);
      }
      expect(sawReady).toBe(true);
      expect(sawOuchAfterReady).toBe(true);
    });
  });
});
