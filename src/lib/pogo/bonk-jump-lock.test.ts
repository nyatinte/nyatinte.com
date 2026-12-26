import { beforeAll, describe, expect, it } from "vite-plus/test";
import { BONK_JUMP_LOCK_MS, FIXED_STEP_MS } from "./constants";
import { stepPogo } from "./cycle";
import { loadPhysics } from "./physics-load";
import { createPogoWorld } from "./pogo-world";
import { createSimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };

function flatConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: 300 },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -20_000, y: 300 },
          { x: 20_000, y: 300 },
        ],
      },
    ],
  };
}

type TimerTimeline = {
  readonly chargingTimeMs: number;
  readonly launchTimeMs: number;
};

async function runTimerTimeline(
  jumpLockMs: number,
  releaseOnCharge: boolean,
): Promise<TimerTimeline> {
  const config = flatConfig();
  const rig = createPogoWorld(await loadPhysics(), config);
  const state = createSimulationState();
  state.jumpTimerMs = jumpLockMs;
  try {
    let chargingTimeMs = Number.NaN;
    let launchTimeMs = Number.NaN;
    let releaseNext = false;
    let input: PogoInputState = HOLD;
    for (let step = 0; step < 160; step += 1) {
      if (releaseNext) {
        input = NONE;
        releaseNext = false;
      }
      const prevPhase = state.phase;
      stepPogo(rig, config, state, input, defaultTunables());
      if (Number.isNaN(chargingTimeMs) && state.phase === "charging") {
        chargingTimeMs = state.simTimeMs;
        releaseNext = releaseOnCharge;
      }
      if (
        !Number.isNaN(chargingTimeMs) &&
        prevPhase === "charging" &&
        state.phase === "air"
      ) {
        launchTimeMs = state.simTimeMs;
        break;
      }
    }
    return { chargingTimeMs, launchTimeMs };
  } finally {
    rig.destroy();
  }
}

beforeAll(async () => {
  await loadPhysics();
});

describe("S2 ジャンプロック", () => {
  it("S2 ジャンプロック中は自動バウンスせず500ms経過後に離陸する", async () => {
    const timeline = await runTimerTimeline(BONK_JUMP_LOCK_MS, false);
    expect(timeline.chargingTimeMs).toBeGreaterThan(0);
    expect(timeline.launchTimeMs).toBeGreaterThanOrEqual(
      BONK_JUMP_LOCK_MS - 1e-6,
    );
    expect(timeline.launchTimeMs).toBeLessThan(
      BONK_JUMP_LOCK_MS + 2 * FIXED_STEP_MS,
    );
  });

  it("S2 ジャンプロック中はリリースしても離陸せず500ms経過後に離陸する", async () => {
    const timeline = await runTimerTimeline(BONK_JUMP_LOCK_MS, true);
    expect(timeline.chargingTimeMs).toBeLessThan(BONK_JUMP_LOCK_MS);
    expect(timeline.launchTimeMs).toBeGreaterThanOrEqual(
      BONK_JUMP_LOCK_MS - 1e-6,
    );
    expect(timeline.launchTimeMs).toBeLessThan(
      BONK_JUMP_LOCK_MS + 2 * FIXED_STEP_MS,
    );
  });

  it("S2 ジャンプロック経過後の先端着地はリリースで即座に離陸する", async () => {
    const timeline = await runTimerTimeline(0, true);
    expect(timeline.chargingTimeMs).toBeGreaterThan(0);
    expect(timeline.launchTimeMs).toBeGreaterThanOrEqual(
      timeline.chargingTimeMs,
    );
    expect(timeline.launchTimeMs - timeline.chargingTimeMs).toBeLessThanOrEqual(
      FIXED_STEP_MS + 1e-6,
    );
  });
});
