import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  BONK_MIN_NORMAL_SPEED,
  BONK_SPIN_DEG_PER_SEC,
  PIXELS_PER_METER,
  REPORT_PX_PER_M,
  TIP_RADIUS,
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
import { createSimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInputState = {
  jump: true,
  left: false,
  right: true,
};
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };
const FLOOR_Y = 300;
const MIN_NORMAL_PX_PER_SEC = BONK_MIN_NORMAL_SPEED * PIXELS_PER_METER;

let api: WebAssembly.Module;

function flatConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: FLOOR_Y },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -20_000, y: FLOOR_Y },
          { x: 20_000, y: FLOOR_Y },
        ],
      },
    ],
  };
}

function cornerConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: FLOOR_Y },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -20_000, y: FLOOR_Y },
          { x: 20_000, y: FLOOR_Y },
        ],
      },
      {
        closed: false,
        points: [
          { x: 204, y: 100 },
          { x: 204, y: FLOOR_Y },
        ],
      },
    ],
  };
}

function placeTilted(
  rig: PogoWorld,
  tipStage: Point2D,
  stageAngleRad: number,
): void {
  const tip = stagePointToPhysics(tipStage);
  const physicsAngle = stageAngleToPhysics(stageAngleRad);
  const lengthM = pxToMeters(BODY_TO_TIP_PX);
  const torso = {
    x: tip.x - Math.sin(physicsAngle) * lengthM,
    y: tip.y + Math.cos(physicsAngle) * lengthM,
  };
  rig.stickBody.setTranslation(tip, true);
  rig.stickBody.setRotation(physicsAngle, true);
  rig.torsoBody.setTranslation(torso, true);
  rig.torsoBody.setRotation(physicsAngle, true);
  rig.stickBody.setLinvel({ x: 0, y: 0 }, true);
  rig.torsoBody.setLinvel({ x: 0, y: 0 }, true);
  rig.stickBody.setAngvel(0, true);
  rig.torsoBody.setAngvel(0, true);
}

beforeAll(async () => {
  api = await loadPhysics();
});

describe("S2 ボンク後の再接地", () => {
  it("S2 ボンク後の先端着地はスタンなしで再接接地する", () => {
    const config = cornerConfig();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    try {
      let bonkStep = -1;
      let replantStep = -1;
      for (let step = 0; step < 40; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        if (bonkStep < 0 && state.ouchFlashRemainingMs > 0) {
          bonkStep = step;
        } else if (
          bonkStep >= 0 &&
          state.phase === "charging" &&
          rig.tipContact() !== null
        ) {
          replantStep = step;
          break;
        }
      }
      expect(bonkStep).toBeGreaterThanOrEqual(0);
      expect(replantStep).toBeGreaterThan(bonkStep);
      expect(replantStep - bonkStep).toBeLessThan(30);
    } finally {
      rig.destroy();
    }
  });
});

describe("S2 床ボンクの反射バウンス", () => {
  it("S2 床へ傾倒するボンクは跳ね続け平伏せず先端で再接接地する", () => {
    const config = flatConfig();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    placeTilted(rig, { x: 200, y: FLOOR_Y - TIP_RADIUS + 0.05 }, degToRad(60));
    try {
      for (let step = 0; step < 8 && state.phase !== "charging"; step += 1) {
        stepPogo(rig, config, state, HOLD, defaultTunables());
      }
      expect(state.phase).toBe("charging");

      let bonked = false;
      for (let step = 0; step < 60; step += 1) {
        stepPogo(rig, config, state, HOLD_RIGHT, defaultTunables());
        if (state.ouchFlashRemainingMs > 0) {
          bonked = true;
          break;
        }
      }
      expect(bonked).toBe(true);
      expect(Math.abs(state.appliedAngularDegPerSec)).toBe(
        BONK_SPIN_DEG_PER_SEC,
      );
      const launchVelocity = physicsVelocityToStage(rig.stickBody.linvel());
      expect(-launchVelocity.y).toBeGreaterThanOrEqual(
        MIN_NORMAL_PX_PER_SEC - 0.01,
      );

      let bounces = 1;
      let previousOuch = state.ouchFlashRemainingMs;
      let torsoTouchRun = 0;
      let maxTorsoTouchRun = 0;
      let replanted = false;
      for (let step = 0; step < 360; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        if (state.ouchFlashRemainingMs > previousOuch) {
          bounces += 1;
        }
        previousOuch = state.ouchFlashRemainingMs;
        if (rig.torsoContact() !== null) {
          torsoTouchRun += 1;
          maxTorsoTouchRun = Math.max(maxTorsoTouchRun, torsoTouchRun);
        } else {
          torsoTouchRun = 0;
        }
        if (
          !replanted &&
          state.phase === "charging" &&
          rig.tipContact() !== null
        ) {
          replanted = true;
        }
      }
      expect(bounces).toBeGreaterThanOrEqual(2);
      expect(maxTorsoTouchRun).toBeLessThan(6);
      expect(replanted).toBe(true);
    } finally {
      rig.destroy();
    }
  });
});

describe("S2 倒立落下のボンクバウンス", () => {
  it("S2 進行方向180度の高所落下はボンク後に小さく跳ね上がる", () => {
    const config = flatConfig();
    const rig = createPogoWorld(api, config);
    const state = createSimulationState();
    const dropPx = 25 * REPORT_PX_PER_M;
    const floorBodyY = FLOOR_Y - TIP_RADIUS - BODY_TO_TIP_PX;
    placeTilted(
      rig,
      { x: 200, y: FLOOR_Y - dropPx - BODY_TO_TIP_PX },
      degToRad(180),
    );
    try {
      let bonked = false;
      for (let step = 0; step < 1200; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        if (state.ouchFlashRemainingMs > 0) {
          bonked = true;
          break;
        }
      }
      expect(bonked).toBe(true);
      let minBodyY = rig.torsoPose().y;
      for (let step = 0; step < 600; step += 1) {
        stepPogo(rig, config, state, NONE, defaultTunables());
        minBodyY = Math.min(minBodyY, rig.torsoPose().y);
      }
      const reboundHeightPx = floorBodyY - minBodyY;
      expect(reboundHeightPx).toBeGreaterThan(0);
      expect(reboundHeightPx).toBeLessThan(dropPx * 0.4);
    } finally {
      rig.destroy();
    }
  });
});
