import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BONK_JUMP_LOCK_MS,
  BONK_SPIN_DEG_PER_SEC,
  BONK_STUNNED_MS,
  BONK_VX_KEEP,
  BONK_VX_MAX_M_PER_SEC,
  FIXED_STEP_MS,
  PIXELS_PER_METER,
} from "./constants";
import { stepPogo } from "./cycle";
import type { Point2D } from "./coords";
import { loadRapier } from "./rapier-load";
import { createPogoWorld, type PogoWorld } from "./rapier-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE = { jump: false, left: false, right: false };
const HOLD = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 2000, maxY: 2000, minX: 0, minY: -2000 };

function rapierVelocityFromStage(
  xPxPerSec: number,
  yPxPerSec: number,
): Point2D {
  return {
    x: xPxPerSec / PIXELS_PER_METER,
    y: -yPxPerSec / PIXELS_PER_METER,
  };
}

function wallConfig(
  wallX: number,
  floorY: number,
  wallRange: readonly [number, number] = [100, 180],
): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: 200 },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: 50, y: floorY },
          { x: 350, y: floorY },
        ],
      },
      {
        closed: false,
        points: [
          { x: wallX, y: wallRange[0] },
          { x: wallX, y: wallRange[1] },
        ],
      },
    ],
  };
}

async function stepWallBonk(
  config: PogoSimulationConfig,
  incomingStageVelocity: Point2D,
): Promise<{
  readonly rig: PogoWorld;
  readonly state: SimulationState;
  readonly velocityAfter: Point2D;
}> {
  const api = await loadRapier();
  const rig = createPogoWorld(api, config);
  const state = createSimulationState();
  state.boostState = { accumulatedDeg: 300, ready: true };
  state.previousLaunchBoosted = true;
  state.impactSpeedPxPerSec = 500;
  rig.setKinematics(
    rapierVelocityFromStage(incomingStageVelocity.x, incomingStageVelocity.y),
    0,
  );
  stepPogo(rig, config, state, NONE, defaultTunables());
  return {
    rig,
    state,
    velocityAfter: rig.stickBody.linvel(),
  };
}

function centeredCeilingBonkConfig(floorY: number): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: 200 },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: 50, y: floorY },
          { x: 350, y: floorY },
        ],
      },
      {
        closed: false,
        points: [
          { x: 200, y: 100 },
          { x: 200, y: 128 },
        ],
      },
    ],
  };
}

type BonkTimeline = {
  readonly bonkStep: number;
  readonly tipContactStep: number;
  readonly chargingStep: number;
  readonly launchStep: number;
};

async function runBonkTimeline(
  floorY: number,
  releaseOnCharge: boolean,
): Promise<BonkTimeline> {
  const config = centeredCeilingBonkConfig(floorY);
  const api = await loadRapier();
  const rig = createPogoWorld(api, config);
  const state = createSimulationState();
  try {
    let bonkStep = -1;
    let tipContactStep = -1;
    let chargingStep = -1;
    let launchStep = -1;
    let releaseNext = false;
    let input: PogoInputState = HOLD;
    for (let step = 0; step < 160; step += 1) {
      if (releaseNext) {
        input = NONE;
        releaseNext = false;
      }
      const prevPhase = state.phase;
      stepPogo(rig, config, state, input, defaultTunables());
      if (bonkStep < 0 && state.ouchFlashRemainingMs > 0) {
        bonkStep = step;
      }
      if (bonkStep >= 0 && tipContactStep < 0 && rig.tipContact() !== null) {
        tipContactStep = step;
      }
      if (bonkStep >= 0 && chargingStep < 0 && state.phase === "charging") {
        chargingStep = step;
        releaseNext = releaseOnCharge;
      }
      if (
        chargingStep >= 0 &&
        prevPhase === "charging" &&
        state.phase === "air"
      ) {
        launchStep = step;
        break;
      }
    }
    return { bonkStep, chargingStep, launchStep, tipContactStep };
  } finally {
    rig.destroy();
  }
}

beforeAll(async () => {
  await loadRapier();
});

describe("S2 ボンク速度クランプ", () => {
  it("S2 壁ボンクはvxを半分にしvyを0にする", async () => {
    const result = await stepWallBonk(wallConfig(208, 500), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(result.velocityAfter.x).toBeCloseTo(
        (300 * BONK_VX_KEEP) / PIXELS_PER_METER,
        4,
      );
      expect(result.velocityAfter.y).toBeCloseTo(0, 4);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 高速ボンクのvxは上限でクランプする", async () => {
    const result = await stepWallBonk(wallConfig(208, 500), {
      x: 100_000,
      y: 100,
    });
    try {
      expect(result.state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(result.velocityAfter.x).toBeCloseTo(BONK_VX_MAX_M_PER_SEC, 4);
      expect(result.velocityAfter.y).toBeCloseTo(0, 4);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 胴体ボンクはスティック先端ではなく胴体速度を使ってクランプする", async () => {
    const config = wallConfig(208, 500);
    const api = await loadRapier();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    rig.torsoBody.setLinvel(rapierVelocityFromStage(400, 200), true);
    rig.stickBody.setLinvel(rapierVelocityFromStage(-100, -100), true);
    try {
      stepPogo(rig, config, state, NONE, defaultTunables());
      const velocityAfter = rig.stickBody.linvel();
      expect(state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(velocityAfter.x).toBeCloseTo(
        (400 * BONK_VX_KEEP) / PIXELS_PER_METER,
        4,
      );
      expect(velocityAfter.y).toBeCloseTo(0, 4);
    } finally {
      rig.destroy();
    }
  });
});

describe("S2 ボンクの状態", () => {
  it("S2 ボンクはブーストを保持し落下復元だけをリセットする", async () => {
    const result = await stepWallBonk(wallConfig(208, 500), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.state.boostState).toEqual({
        accumulatedDeg: 300,
        ready: true,
      });
      expect(result.state.previousLaunchBoosted).toBe(false);
      expect(result.state.impactSpeedPxPerSec).toBe(0);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 ボンクはスタン250msとジャンプロック500msを設定する", async () => {
    const result = await stepWallBonk(wallConfig(208, 500), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.state.stunnedTimerMs).toBe(BONK_STUNNED_MS);
      expect(result.state.jumpTimerMs).toBe(BONK_JUMP_LOCK_MS);
    } finally {
      result.rig.destroy();
    }
  });
});

describe("S2 ボンクの回転", () => {
  it("S2 頭部ヒットは接触点と法線の外積符号で640deg/sにする", async () => {
    const config = wallConfig(208, 500, [100, 145]);
    const result = await stepWallBonk(config, { x: 300, y: 0 });
    try {
      const contact = result.rig.torsoContact();
      expect(contact?.part).toBe("head");
      const cross =
        contact!.offset.x * contact!.normal.y -
        contact!.offset.y * contact!.normal.x;
      expect(result.state.appliedAngularDegPerSec).toBe(
        Math.sign(cross) * BONK_SPIN_DEG_PER_SEC,
      );
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 垂直壁面への直立平行ヒットでは複数接触点を平均し接触オフセットを胴体中央付近にする", async () => {
    const config = wallConfig(208, 500, [100, 180]);
    const result = await stepWallBonk(config, { x: 300, y: 0 });
    try {
      const contact = result.rig.torsoContact();
      expect(contact).not.toBeNull();
      expect(Math.abs(contact!.offset.y)).toBeLessThan(1);
    } finally {
      result.rig.destroy();
    }
  });
});

describe("S2 ボンク後のタイマー", () => {
  it("S2 スタン中は先端着地を無視し250ms経過後に接地を再開する", async () => {
    const timeline = await runBonkTimeline(212, false);
    expect(timeline.bonkStep).toBeGreaterThanOrEqual(0);
    expect(timeline.tipContactStep).toBeGreaterThanOrEqual(timeline.bonkStep);
    expect(
      (timeline.tipContactStep - timeline.bonkStep) * FIXED_STEP_MS,
    ).toBeLessThan(BONK_STUNNED_MS);
    expect(timeline.chargingStep).toBeGreaterThan(timeline.tipContactStep);
    expect(
      (timeline.chargingStep - timeline.bonkStep) * FIXED_STEP_MS,
    ).toBeGreaterThanOrEqual(BONK_STUNNED_MS - 1e-6);
  });

  it("S2 ジャンプロック中はリリースしても離陸せず500ms経過後に離陸する", async () => {
    const timeline = await runBonkTimeline(212, true);
    expect(timeline.chargingStep).toBeGreaterThanOrEqual(0);
    expect(
      (timeline.chargingStep - timeline.bonkStep) * FIXED_STEP_MS,
    ).toBeLessThan(BONK_JUMP_LOCK_MS);
    expect(timeline.launchStep).toBeGreaterThan(timeline.chargingStep);
    expect(
      (timeline.launchStep - timeline.bonkStep) * FIXED_STEP_MS,
    ).toBeGreaterThanOrEqual(BONK_JUMP_LOCK_MS - 1e-6);
    expect(
      (timeline.launchStep - timeline.bonkStep) * FIXED_STEP_MS,
    ).toBeLessThan(BONK_JUMP_LOCK_MS + 2 * FIXED_STEP_MS);
  });

  it("S2 ジャンプロック経過後の先端着地はリリースで即座に離陸する", async () => {
    const timeline = await runBonkTimeline(340, true);
    expect(timeline.tipContactStep).toBeGreaterThanOrEqual(0);
    expect(
      (timeline.tipContactStep - timeline.bonkStep) * FIXED_STEP_MS,
    ).toBeGreaterThan(BONK_JUMP_LOCK_MS);
    expect(timeline.chargingStep).toBe(timeline.tipContactStep);
    expect(timeline.launchStep).toBeGreaterThanOrEqual(timeline.chargingStep);
    expect(timeline.launchStep - timeline.chargingStep).toBeLessThanOrEqual(1);
  });
});
