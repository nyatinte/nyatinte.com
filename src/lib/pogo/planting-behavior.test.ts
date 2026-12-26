import { beforeAll, describe, expect, it } from "vite-plus/test";
import { BODY_TO_TIP_PX, PLANTED_LEAN_MAX_DEG, TIP_RADIUS } from "./constants";
import { stepPogo } from "./cycle";
import {
  degToRad,
  pxToMeters,
  radToDeg,
  stageAngleToPhysics,
  stagePointToPhysics,
  type Point2D,
} from "./coords";
import { loadPhysics } from "./physics-load";
import { createPogoWorld, type PogoWorld } from "./pogo-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const PAD_Y = 300;
const WALL_X = 200;
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInputState = {
  jump: true,
  left: false,
  right: true,
};
const HOLD_LEFT: PogoInputState = {
  jump: true,
  left: true,
  right: false,
};
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };

let api: WebAssembly.Module;

function flatConfig(maxX = 20_000): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: PAD_Y },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -20_000, y: PAD_Y },
          { x: maxX, y: PAD_Y },
        ],
      },
    ],
  };
}

function wallConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 300, y: 200 },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: WALL_X, y: 100 },
          { x: WALL_X, y: 300 },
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

type PlantedScenario = {
  readonly config: PogoSimulationConfig;
  readonly rig: PogoWorld;
  readonly state: SimulationState;
};

function createRig(
  config: PogoSimulationConfig,
  tipStage: Point2D,
  stageAngleRad: number,
): PlantedScenario {
  const rig = createPogoWorld(api, config);
  placeTilted(rig, tipStage, stageAngleRad);
  return { config, rig, state: createSimulationState() };
}

function step(scenario: PlantedScenario, input: PogoInputState): void {
  stepPogo(
    scenario.rig,
    scenario.config,
    scenario.state,
    input,
    defaultTunables(),
  );
}

function lockOnFloor(
  stageAngleDeg: number,
  input: PogoInputState = HOLD,
  config: PogoSimulationConfig = flatConfig(),
): PlantedScenario {
  const scenario = createRig(
    config,
    { x: 200, y: PAD_Y - TIP_RADIUS + 0.05 },
    degToRad(stageAngleDeg),
  );
  for (let stepIndex = 0; stepIndex < 8; stepIndex += 1) {
    step(scenario, input);
    if (scenario.state.phase === "charging") {
      return scenario;
    }
  }
  throw new Error("tip did not plant");
}

beforeAll(async () => {
  api = await loadPhysics();
});

describe("全サーフェス先端接地", () => {
  it("壁に接地した先端は重力で滑らずアンカーを保つ", () => {
    const scenario = createRig(
      wallConfig(),
      { x: WALL_X + TIP_RADIUS - 0.05, y: 200 },
      Math.PI / 2,
    );
    try {
      for (let stepIndex = 0; stepIndex < 8; stepIndex += 1) {
        step(scenario, HOLD);
        if (scenario.state.phase === "charging") {
          break;
        }
      }
      expect(scenario.state.phase).toBe("charging");
      expect(scenario.rig.hasPivot()).toBe(true);
      const anchor = scenario.rig.tipPose();
      let maxDrift = 0;
      for (let stepIndex = 0; stepIndex < 10; stepIndex += 1) {
        step(scenario, HOLD);
        const tip = scenario.rig.tipPose();
        maxDrift = Math.max(
          maxDrift,
          Math.hypot(tip.x - anchor.x, tip.y - anchor.y),
        );
      }
      expect(scenario.state.phase).toBe("charging");
      expect(maxDrift).toBeLessThan(0.5);
    } finally {
      scenario.rig.destroy();
    }
  });

  it("法線から60度傾いた先端着地はボンクせず接地する", () => {
    const scenario = lockOnFloor(60);
    try {
      expect(scenario.state.phase).toBe("charging");
      expect(scenario.state.ouchFlashRemainingMs).toBe(0);
      expect(radToDeg(scenario.rig.torsoPose().angleRad)).toBeGreaterThan(58);
      for (let stepIndex = 0; stepIndex < 4; stepIndex += 1) {
        step(scenario, HOLD);
        expect(scenario.state.phase).toBe("charging");
        expect(scenario.state.ouchFlashRemainingMs).toBe(0);
      }
    } finally {
      scenario.rig.destroy();
    }
  });

  it("82度の急傾斜で先端着地してもボンクせず接地を保ち上限超えまでボンクしない", () => {
    const scenario = lockOnFloor(82);
    try {
      expect(scenario.state.phase).toBe("charging");
      expect(scenario.state.ouchFlashRemainingMs).toBe(0);
      expect(radToDeg(scenario.rig.torsoPose().angleRad)).toBeGreaterThan(80);
      for (let stepIndex = 0; stepIndex < 4; stepIndex += 1) {
        step(scenario, HOLD);
        expect(scenario.state.phase).toBe("charging");
        expect(scenario.state.ouchFlashRemainingMs).toBe(0);
      }
    } finally {
      scenario.rig.destroy();
    }

    const leanScenario = lockOnFloor(60);
    try {
      let bonkedAtDeg = Number.NaN;
      for (let stepIndex = 0; stepIndex < 24; stepIndex += 1) {
        step(leanScenario, HOLD_RIGHT);
        if (leanScenario.state.ouchFlashRemainingMs > 0) {
          bonkedAtDeg = Math.abs(
            radToDeg(leanScenario.rig.torsoPose().angleRad),
          );
          break;
        }
      }
      expect(bonkedAtDeg).toBeGreaterThan(PLANTED_LEAN_MAX_DEG);
    } finally {
      leanScenario.rig.destroy();
    }
  });

  it("接地中に傾き上限を超えて外側へ傾くとボンクする", () => {
    const scenario = lockOnFloor(60);
    try {
      let bonked = false;
      for (let stepIndex = 0; stepIndex < 24; stepIndex += 1) {
        step(scenario, HOLD_RIGHT);
        if (scenario.state.ouchFlashRemainingMs > 0) {
          bonked = true;
          break;
        }
      }
      expect(bonked).toBe(true);
      expect(
        Math.abs(radToDeg(scenario.rig.torsoPose().angleRad)),
      ).toBeGreaterThan(PLANTED_LEAN_MAX_DEG);
    } finally {
      scenario.rig.destroy();
    }
  });

  it("傾き上限を超えた姿勢から法線へ戻る方向へ傾けてもボンクしない", () => {
    const scenario = lockOnFloor(
      PLANTED_LEAN_MAX_DEG + 1,
      HOLD,
      flatConfig(200 + TIP_RADIUS),
    );
    try {
      const firstAlignmentDeg = Math.abs(
        radToDeg(scenario.rig.torsoPose().angleRad),
      );
      expect(firstAlignmentDeg).toBeGreaterThan(PLANTED_LEAN_MAX_DEG);
      expect(scenario.state.ouchFlashRemainingMs).toBe(0);
      let lastAlignmentDeg = firstAlignmentDeg;
      for (let stepIndex = 0; stepIndex < 8; stepIndex += 1) {
        step(scenario, HOLD_LEFT);
        expect(scenario.state.ouchFlashRemainingMs).toBe(0);
        lastAlignmentDeg = Math.abs(
          radToDeg(scenario.rig.torsoPose().angleRad),
        );
      }
      expect(lastAlignmentDeg).toBeLessThan(firstAlignmentDeg);
    } finally {
      scenario.rig.destroy();
    }
  });
});
