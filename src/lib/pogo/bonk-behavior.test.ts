import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  BONK_BOUNCE_RESTITUTION,
  BONK_JUMP_LOCK_MS,
  BONK_MIN_NORMAL_SPEED,
  BONK_SPIN_DEG_PER_SEC,
  PIXELS_PER_METER,
  STICK_MASS_KG,
  TORSO_MASS_KG,
} from "./constants";
import { stepPogo } from "./cycle";
import {
  degToRad,
  pxToMeters,
  physicsVelocityToStage,
  stageAngleToPhysics,
  stagePointToPhysics,
  type Point2D,
} from "./coords";
import { loadPhysics } from "./physics-load";
import { createPogoWorld, type PogoWorld } from "./pogo-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE: PogoInputState = { jump: false, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };
const MIN_NORMAL_PX_PER_SEC = BONK_MIN_NORMAL_SPEED * PIXELS_PER_METER;

let api: WebAssembly.Module;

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

function physicsVelocityFromStage(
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
  state.impactSpeedPxPerSec = 500;
  rig.setKinematics(
    physicsVelocityFromStage(incomingStageVelocity.x, incomingStageVelocity.y),
    0,
  );
  stepPogo(rig, config, state, NONE, defaultTunables());
  return {
    rig,
    state,
    velocityAfter: physicsVelocityToStage(rig.stickBody.linvel()),
  };
}

beforeAll(async () => {
  api = await loadPhysics();
});

describe("S2 ボンクの反射", () => {
  it("S2 壁ボンクは法線方向へ反発し接線速度を落とす", async () => {
    const result = await stepWallBonk(wallConfig(204), {
      x: 1000,
      y: 50,
    });
    try {
      expect(result.state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(result.velocityAfter.x).toBeCloseTo(
        -1000 * BONK_BOUNCE_RESTITUTION,
        2,
      );
      expect(result.velocityAfter.y).toBeCloseTo(0, 1);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 高速ボンクでも水平速度をクランプせず接線速度を落とす", async () => {
    const result = await stepWallBonk(wallConfig(204), {
      x: 100_000,
      y: 100,
    });
    try {
      expect(result.velocityAfter.x).toBeCloseTo(
        -100_000 * BONK_BOUNCE_RESTITUTION,
        1,
      );
      expect(result.velocityAfter.y).toBeCloseTo(0, 1);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 遅い壁ボンクは最小法線速度まで持ち上げ接線速度を落とす", async () => {
    const result = await stepWallBonk(wallConfig(204), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.velocityAfter.x).toBeCloseTo(-MIN_NORMAL_PX_PER_SEC, 2);
      expect(result.velocityAfter.y).toBeCloseTo(0, 2);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 胴体ボンクはスティック先端ではなく胴体速度を使って法線方向へ反射する", async () => {
    const config = wallConfig(204);
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    rig.torsoBody.setLinvel(physicsVelocityFromStage(700, 200), true);
    rig.stickBody.setLinvel(physicsVelocityFromStage(-100, -100), true);
    try {
      stepPogo(rig, config, state, NONE, defaultTunables());
      const velocityAfter = physicsVelocityToStage(rig.stickBody.linvel());
      expect(state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(velocityAfter.x).toBeCloseTo(-700 * BONK_BOUNCE_RESTITUTION, 2);
      expect(velocityAfter.y).toBeCloseTo(0, 2);
    } finally {
      rig.destroy();
    }
  });

  it("S2 水平速度を伴う床ボンクは直後にx速度を0にし後続フレームでも滑らない", () => {
    const floorY = 300;
    const config: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: floorY },
      stageBounds: STAGE_BOUNDS,
      terrain: [
        {
          closed: false,
          points: [
            { x: -2000, y: floorY },
            { x: 2000, y: floorY },
          ],
        },
      ],
    };
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    const angleRad = degToRad(110);
    const physicsAngle = stageAngleToPhysics(angleRad);
    const tipStage = { x: 200, y: floorY - 30 };
    const tip = stagePointToPhysics(tipStage);
    const lengthM = pxToMeters(BODY_TO_TIP_PX);
    rig.stickBody.setTranslation(tip, true);
    rig.stickBody.setRotation(physicsAngle, true);
    rig.torsoBody.setTranslation(
      {
        x: tip.x - Math.sin(physicsAngle) * lengthM,
        y: tip.y + Math.cos(physicsAngle) * lengthM,
      },
      true,
    );
    rig.torsoBody.setRotation(physicsAngle, true);
    rig.setKinematics(physicsVelocityFromStage(1000, 200), 0);
    try {
      let bonked = false;
      for (let step = 0; step < 30; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        if (state.ouchFlashRemainingMs > 0) {
          bonked = true;
          break;
        }
      }
      expect(bonked).toBe(true);
      const velocityAtBonk = physicsVelocityToStage(rig.torsoBody.linvel());
      expect(Math.abs(velocityAtBonk.x)).toBeLessThan(0.1);
      expect(velocityAtBonk.y).toBeLessThanOrEqual(
        -(MIN_NORMAL_PX_PER_SEC - 1e-2),
      );
      const xAtBonk = rig.torsoPose().x;
      for (let frame = 0; frame < 15; frame += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        const torsoVel = physicsVelocityToStage(rig.torsoBody.linvel());
        const stickVel = physicsVelocityToStage(rig.stickBody.linvel());
        const comVx =
          (TORSO_MASS_KG * torsoVel.x + STICK_MASS_KG * stickVel.x) /
          (TORSO_MASS_KG + STICK_MASS_KG);
        expect(Math.abs(comVx)).toBeLessThan(1);
        expect(Math.abs(rig.torsoPose().x - xAtBonk)).toBeLessThan(1);
      }
    } finally {
      rig.destroy();
    }
  });

  it("S2 ボンクはブーストを保持し落下復元だけをリセットする", async () => {
    const result = await stepWallBonk(wallConfig(204), {
      x: 1000,
      y: 50,
    });
    try {
      expect(result.state.boostState).toEqual({
        accumulatedDeg: 300,
        ready: true,
      });
      expect(result.state.impactSpeedPxPerSec).toBe(0);
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 ボンクはジャンプロックを設定する", async () => {
    const result = await stepWallBonk(wallConfig(204), {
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
  it("S2 頭部ヒットは接触点と法線の外積符号で240deg/sにする", async () => {
    const result = await stepWallBonk(wallConfig(204, [100, 145]), {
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
    const result = await stepWallBonk(wallConfig(204), { x: 300, y: 0 });
    try {
      const contact = result.rig.torsoContact();
      expect(contact).not.toBeNull();
      expect(Math.abs(contact!.offset.y)).toBeLessThan(1);
    } finally {
      result.rig.destroy();
    }
  });
});
