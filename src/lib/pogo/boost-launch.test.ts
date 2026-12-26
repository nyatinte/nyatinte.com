import { beforeAll, describe, expect, it } from "vite-plus/test";
import { FIXED_STEP_MS, REPORT_PX_PER_M, TIP_RADIUS } from "./constants";
import { loadPhysics } from "./physics-load";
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

function steerInput(angleDeg: number, targetDeg: number): PogoInputState {
  const error = angleDeg - targetDeg;
  if (Math.abs(error) <= 2.5) {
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
  await loadPhysics();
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
        expect(snapshot.boostSpark).toBeNull();
        prevGrounded = snapshot.grounded;
      }
      expect(launches).toBeGreaterThanOrEqual(2);
    });
  });

  it("285度回転チャージ中の待機では増えずブースト離陸時だけ1増え2回目で2になる", async () => {
    await withSim(flatConfig(PAD_Y - 85 * REPORT_PX_PER_M), (sim) => {
      const first = sim.step(0, HOLD);
      const tracker = createAngleTracker(first.body.angleRad);
      let prevGrounded = first.grounded;
      let prevReady = first.boostReady;
      let prevCount = first.boostLaunchCount;
      let prevTip = first.tip;
      let sawReadyWhileCharging = false;
      const sparkIds: Array<number> = [];
      let flightIndex = 0;
      let lastSnapshot: PogoSnapshot = first;

      for (let step = 0; step < 3600; step += 1) {
        let input = HOLD;
        if (!prevGrounded) {
          input = steerInput(
            (tracker.unwrappedRad * 180) / Math.PI,
            360 * (flightIndex + 1),
          );
        }
        const snapshot = sim.step(FIXED_STEP_MS, input);
        updateAngleDeg(tracker, snapshot.body.angleRad);

        if (snapshot.grounded && snapshot.boostReady) {
          sawReadyWhileCharging = true;
          expect(snapshot.boostLaunchCount).toBe(prevCount);
          expect(snapshot.boostSpark).toBeNull();
        }
        if (prevGrounded && !snapshot.grounded) {
          flightIndex += 1;
          if (prevReady) {
            expect(snapshot.boostLaunchCount).toBe(prevCount + 1);
            expect(snapshot.boostReady).toBe(false);
            expect(snapshot.boostSpark).not.toBeNull();
            expect(snapshot.boostSpark?.id).toBe(snapshot.boostLaunchCount);
            const expectedX =
              prevTip.x - Math.sin(prevTip.angleRad) * TIP_RADIUS;
            const expectedY =
              prevTip.y + Math.cos(prevTip.angleRad) * TIP_RADIUS;
            expect(
              Math.hypot(
                snapshot.boostSpark!.x - expectedX,
                snapshot.boostSpark!.y - expectedY,
              ),
            ).toBeLessThanOrEqual(1);
            expect(
              Math.abs(snapshot.boostSpark!.y - PAD_Y),
            ).toBeLessThanOrEqual(2);
            sparkIds.push(snapshot.boostSpark!.id);
          } else {
            expect(snapshot.boostLaunchCount).toBe(prevCount);
            expect(snapshot.boostSpark).toBeNull();
          }
        } else {
          expect(snapshot.boostSpark).toBeNull();
        }
        prevGrounded = snapshot.grounded;
        prevReady = snapshot.boostReady;
        prevCount = snapshot.boostLaunchCount;
        prevTip = snapshot.tip;
        lastSnapshot = snapshot;
        if (snapshot.boostLaunchCount >= 2) {
          break;
        }
      }

      expect(sawReadyWhileCharging).toBe(true);
      expect(lastSnapshot.boostLaunchCount).toBe(2);
      expect(sparkIds).toEqual([1, 2]);
    });
  });

  it("285度発動後にボンクしても boostLaunchCount は増えない", async () => {
    await withSim(flatConfig(PAD_Y - 130 * REPORT_PX_PER_M), (sim) => {
      let sawReady = false;
      let sawOuchAfterReady = false;
      let stepsAfterOuch = 0;
      for (let step = 0; step < 1200; step += 1) {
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
          expect(snapshot.boostReady).toBe(true);
        }
        expect(snapshot.boostLaunchCount).toBe(0);
        expect(snapshot.boostSpark).toBeNull();
        if (sawOuchAfterReady) {
          stepsAfterOuch += 1;
          if (stepsAfterOuch >= 10) {
            break;
          }
        }
      }
      expect(sawReady).toBe(true);
      expect(sawOuchAfterReady).toBe(true);
    });
  });
});
