import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BONK_MIN_RECOIL_M_PER_SEC,
  BONK_NORMAL_RESTITUTION,
  BONK_SPIN_HEAD_DEG_PER_SEC,
  BONK_SPRING_LOCK_MS,
  BONK_TANGENT_KEEP,
  FIXED_STEP_MS,
  PIXELS_PER_METER,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  REPORT_PX_PER_M,
} from "./constants";
import { stepPogo } from "./cycle";
import { degToRad, type Point2D } from "./coords";
import { loadRapier } from "./rapier-load";
import { createPogoWorld, type PogoWorld } from "./rapier-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE = { jump: false, left: false, right: false };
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

beforeAll(async () => {
  await loadRapier();
});

describe("S2 ボンク速度分解と最小リコイル", () => {
  it("S2 高速斜めボンクは法線0.5倍と接線0.35倍を残す", async () => {
    const result = await stepWallBonk(wallConfig(208, 500), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(result.velocityAfter.x).toBeCloseTo(
        (-300 * BONK_NORMAL_RESTITUTION) / PIXELS_PER_METER,
        4,
      );
      expect(result.velocityAfter.y).toBeCloseTo(
        (-50 * BONK_TANGENT_KEEP) / PIXELS_PER_METER,
        4,
      );
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 低速ボンクでも2m/sの最小リコイルで外向きに跳ね返る", async () => {
    const result = await stepWallBonk(wallConfig(207, 500), {
      x: 30,
      y: 0,
    });
    try {
      expect(result.state.ouchFlashRemainingMs).toBeGreaterThan(0);
      expect(result.velocityAfter.x).toBeCloseTo(
        (-BONK_MIN_RECOIL_M_PER_SEC * REPORT_PX_PER_M) / PIXELS_PER_METER,
        4,
      );
    } finally {
      result.rig.destroy();
    }
  });

  it("S2 胴体ボンクはスティック先端ではなく胴体速度を使って跳ね返る", async () => {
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
        (-400 * BONK_NORMAL_RESTITUTION) / PIXELS_PER_METER,
        4,
      );
      expect(velocityAfter.y).toBeCloseTo(
        (-200 * BONK_TANGENT_KEEP) / PIXELS_PER_METER,
        4,
      );
    } finally {
      rig.destroy();
    }
  });
});

describe("S2 ボンクの状態ゼロ化", () => {
  it("S2 ボンクはブーストと落下復元を消しつつ直線速度を残す", async () => {
    const result = await stepWallBonk(wallConfig(208, 500), {
      x: 300,
      y: 50,
    });
    try {
      expect(result.state.boostState).toEqual({
        accumulatedDeg: 0,
        ready: false,
      });
      expect(result.state.previousLaunchBoosted).toBe(false);
      expect(result.state.impactSpeedPxPerSec).toBe(0);
      expect(Math.abs(result.velocityAfter.x)).toBeGreaterThan(0);
      expect(Math.abs(result.velocityAfter.y)).toBeGreaterThan(0);
    } finally {
      result.rig.destroy();
    }
  });
});

describe("S2 ボンクの部位別回転衝撃", () => {
  it("S2 頭部ヒットは接触点と法線の外積符号で540deg/sを加える", async () => {
    const config = wallConfig(208, 500, [100, 145]);
    const result = await stepWallBonk(config, { x: 300, y: 0 });
    try {
      const contact = result.rig.torsoContact();
      expect(contact?.part).toBe("head");
      const cross =
        contact!.offset.x * contact!.normal.y -
        contact!.offset.y * contact!.normal.x;
      expect(result.state.appliedAngularDegPerSec).toBe(
        Math.sign(cross) * BONK_SPIN_HEAD_DEG_PER_SEC,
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

describe("S2 ボンク後のスプリングロック", () => {
  it("S2 ボンクから200ms以内の先端接地では跳ねず、200ms経過後に再開する", async () => {
    const config = centeredCeilingBonkConfig(212);
    const api = await loadRapier();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    try {
      let bonkStep = -1;
      let tipContactStep = -1;
      let chargingStep = -1;
      let prevOuch = false;
      for (let step = 0; step < 80; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        const ouch = state.ouchFlashRemainingMs > 0;
        if (bonkStep < 0 && ouch && !prevOuch) {
          bonkStep = step;
        }
        if (bonkStep >= 0 && tipContactStep < 0 && rig.tipContact() !== null) {
          tipContactStep = step;
        }
        if (bonkStep >= 0 && chargingStep < 0 && state.phase === "charging") {
          chargingStep = step;
        }
        prevOuch = ouch;
        if (chargingStep >= 0) {
          break;
        }
      }
      expect(bonkStep).toBeGreaterThanOrEqual(0);
      expect(tipContactStep).toBeGreaterThanOrEqual(bonkStep);
      expect((tipContactStep - bonkStep) * FIXED_STEP_MS).toBeLessThan(
        BONK_SPRING_LOCK_MS,
      );
      expect((chargingStep - bonkStep) * FIXED_STEP_MS).toBeGreaterThanOrEqual(
        BONK_SPRING_LOCK_MS - 1e-6,
      );
    } finally {
      rig.destroy();
    }
  });

  it("S2 ボンクから200msより後の先端接地は即座に跳ねる", async () => {
    const config = centeredCeilingBonkConfig(250);
    const api = await loadRapier();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    try {
      let bonkStep = -1;
      let tipContactStep = -1;
      let chargingStep = -1;
      let prevOuch = false;
      for (let step = 0; step < 80; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        const ouch = state.ouchFlashRemainingMs > 0;
        if (bonkStep < 0 && ouch && !prevOuch) {
          bonkStep = step;
        }
        if (bonkStep >= 0 && tipContactStep < 0 && rig.tipContact() !== null) {
          tipContactStep = step;
        }
        if (bonkStep >= 0 && chargingStep < 0 && state.phase === "charging") {
          chargingStep = step;
        }
        prevOuch = ouch;
        if (chargingStep >= 0) {
          break;
        }
      }
      expect(bonkStep).toBeGreaterThanOrEqual(0);
      expect((tipContactStep - bonkStep) * FIXED_STEP_MS).toBeGreaterThan(
        BONK_SPRING_LOCK_MS,
      );
      expect(Math.abs(chargingStep - tipContactStep)).toBeLessThanOrEqual(1);
    } finally {
      rig.destroy();
    }
  });
});

describe("S2 炭鉱の通路での反発", () => {
  it("S2 壁に頭をぶつけると水平速度が反転し反対側の壁へ届く", async () => {
    const rightWallX = 232;
    const leftWallX = 100;
    const config: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: 300 },
      stageBounds: STAGE_BOUNDS,
      terrain: [
        {
          closed: false,
          points: [
            { x: leftWallX, y: 0 },
            { x: leftWallX, y: 700 },
          ],
        },
        {
          closed: false,
          points: [
            { x: rightWallX, y: 0 },
            { x: rightWallX, y: 700 },
          ],
        },
      ],
    };
    const api = await loadRapier();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    rig.setChargingAngle(degToRad(15));
    rig.setKinematics({ x: 8, y: 0 }, 0);
    try {
      let firstBonkVelocityBefore: Point2D | null = null;
      let firstBonkVelocityAfter: Point2D | null = null;
      let reachedOppositeWall = false;
      let prevOuch = false;
      for (let step = 0; step < 120; step += 1) {
        const before = rig.stickBody.linvel();
        stepPogo(rig, config, state, NONE, defaultTunables());
        const ouch = state.ouchFlashRemainingMs > 0;
        if (firstBonkVelocityBefore === null && ouch && !prevOuch) {
          firstBonkVelocityBefore = before;
          firstBonkVelocityAfter = rig.stickBody.linvel();
          expect(Math.abs(state.appliedAngularDegPerSec)).toBe(
            BONK_SPIN_HEAD_DEG_PER_SEC,
          );
        }
        prevOuch = ouch;
        const angle = rig.torsoBody.rotation();
        const halfWidth =
          (PLAYER_WIDTH / 2) * Math.abs(Math.cos(angle)) +
          (PLAYER_HEIGHT / 2) * Math.abs(Math.sin(angle));
        if (
          firstBonkVelocityBefore !== null &&
          rig.bodyCenterStage().x - halfWidth <= leftWallX + 1
        ) {
          reachedOppositeWall = true;
          break;
        }
      }
      expect(firstBonkVelocityBefore).not.toBeNull();
      expect(firstBonkVelocityBefore!.x).toBeGreaterThan(0);
      expect(firstBonkVelocityAfter!.x).toBeLessThan(0);
      expect(reachedOppositeWall).toBe(true);
    } finally {
      rig.destroy();
    }
  });
});
