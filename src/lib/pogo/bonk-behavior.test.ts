import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BONK_JUMP_LOCK_MS,
  BONK_MIN_NORMAL_SPEED,
  BONK_SPIN_DEG_PER_SEC,
  PIXELS_PER_METER,
} from "./constants";
import { stepPogo } from "./cycle";
import { rapierVelocityToStage, type Point2D } from "./coords";
import { loadRapier, type RapierApi } from "./rapier-load";
import { createPogoWorld, type PogoWorld } from "./rapier-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE: PogoInputState = { jump: false, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };
const MIN_NORMAL_PX_PER_SEC = BONK_MIN_NORMAL_SPEED * PIXELS_PER_METER;

let api: RapierApi;

function wallConfig(
  wallX: number,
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
          { x: 50, y: 500 },
          { x: 350, y: 500 },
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

function rapierVelocityFromStage(
  xPxPerSec: number,
  yPxPerSec: number,
): Point2D {
  return {
    x: xPxPerSec / PIXELS_PER_METER,
    y: -yPxPerSec / PIXELS_PER_METER,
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
    velocityAfter: rapierVelocityToStage(rig.stickBody.linvel()),
  };
}

beforeAll(async () => {
  api = await loadRapier();
});

describe("S2 ボンクの反射", () => {
  it("S2 壁ボンクは法線方向へ反発し接線速度を保つ", async () => {
    const result = await stepWallBonk(wallConfig(208), {
      x: 1000,
      y: 50,
    });
    try {
      expect(result.state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(result.velocityAfter.x).toBeCloseTo(-850, 4);
      expect(result.velocityAfter.y).toBeCloseTo(50, 4);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 高速ボンクでも水平速度をクランプしない", async () => {
    const result = await stepWallBonk(wallConfig(208), {
      x: 100_000,
      y: 100,
    });
    try {
      expect(result.velocityAfter.x).toBeCloseTo(-85_000, 4);
      expect(result.velocityAfter.y).toBeCloseTo(100, 4);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 遅い壁ボンクは最小法線速度まで持ち上げる", async () => {
    const result = await stepWallBonk(wallConfig(208), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.velocityAfter.x).toBeCloseTo(-MIN_NORMAL_PX_PER_SEC, 4);
      expect(result.velocityAfter.y).toBeCloseTo(50, 4);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 胴体ボンクはスティック先端ではなく胴体速度を使って反射する", async () => {
    const config = wallConfig(208);
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    rig.torsoBody.setLinvel(rapierVelocityFromStage(400, 200), true);
    rig.stickBody.setLinvel(rapierVelocityFromStage(-100, -100), true);
    try {
      stepPogo(rig, config, state, NONE, defaultTunables());
      const velocityAfter = rapierVelocityToStage(rig.stickBody.linvel());
      expect(state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(velocityAfter.x).toBeCloseTo(-340, 4);
      expect(velocityAfter.y).toBeCloseTo(200, 4);
    } finally {
      rig.destroy();
    }
  });

  it("S2 ボンクはブーストを保持し落下復元だけをリセットする", async () => {
    const result = await stepWallBonk(wallConfig(208), {
      x: 1000,
      y: 50,
    });
    try {
      expect(result.state.boostState).toEqual({
        accumulatedDeg: 300,
        ready: true,
      });
      expect(result.state.previousLaunchBoosted).toBe(true);
      expect(result.state.impactSpeedPxPerSec).toBe(0);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 ボンクはジャンプロックを設定する", async () => {
    const result = await stepWallBonk(wallConfig(208), {
      x: 1000,
      y: 50,
    });
    try {
      expect(result.state.jumpTimerMs).toBe(BONK_JUMP_LOCK_MS);
    } finally {
      result.rig.destroy();
    }
  });
});

describe("S2 ボンクの回転", () => {
  it("S2 頭部ヒットは接触点と法線の外積符号で320deg/sにする", async () => {
    const result = await stepWallBonk(wallConfig(208, [100, 145]), {
      x: 300,
      y: 0,
    });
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

  it("S2 垂直壁面への直立平行ヒットでは接触オフセットを胴体中央付近にする", async () => {
    const result = await stepWallBonk(wallConfig(208), { x: 300, y: 0 });
    try {
      const contact = result.rig.torsoContact();
      expect(contact).not.toBeNull();
      expect(Math.abs(contact!.offset.y)).toBeLessThan(1);
    } finally {
      result.rig.destroy();
    }
  });
});
