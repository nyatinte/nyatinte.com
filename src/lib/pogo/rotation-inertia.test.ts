import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_SEC,
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
} from "./constants";
import { stepPogo } from "./cycle";
import { loadRapier, type RapierApi } from "./rapier-load";
import { createPogoWorld, type PogoWorld } from "./rapier-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD_RIGHT: PogoInputState = { jump: false, left: false, right: true };
const HOLD_LEFT: PogoInputState = { jump: false, left: true, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 4000, minX: -4000, minY: -6000 };

let api: RapierApi;

function airConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: -2000 },
    stageBounds: STAGE_BOUNDS,
    terrain: [],
  };
}

function wallConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 204, y: 300 },
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: 208, y: 280 },
          { x: 208, y: 310 },
        ],
      },
    ],
  };
}

type Rig = {
  readonly config: PogoSimulationConfig;
  readonly rig: PogoWorld;
  readonly state: SimulationState;
};

function createRig(config: PogoSimulationConfig): Rig {
  return {
    config,
    rig: createPogoWorld(api, config),
    state: createSimulationState(),
  };
}

function step(scenario: Rig, input: PogoInputState): void {
  stepPogo(
    scenario.rig,
    scenario.config,
    scenario.state,
    input,
    defaultTunables(),
  );
}

type AngleTracker = {
  prevWrappedRad: number;
  unwrappedRad: number;
};

function createAngleTracker(rig: PogoWorld): AngleTracker {
  const wrapped = rig.torsoPose().angleRad;
  return { prevWrappedRad: wrapped, unwrappedRad: wrapped };
}

function updateAngleDeg(rig: PogoWorld, tracker: AngleTracker): number {
  const wrapped = rig.torsoPose().angleRad;
  const rawDelta = wrapped - tracker.prevWrappedRad;
  const delta = Math.atan2(Math.sin(rawDelta), Math.cos(rawDelta));
  tracker.unwrappedRad += delta;
  tracker.prevWrappedRad = wrapped;
  return (tracker.unwrappedRad * 180) / Math.PI;
}

function accelerateToMax(scenario: Rig, tracker: AngleTracker): number {
  for (let i = 0; i < 24; i += 1) {
    step(scenario, HOLD_RIGHT);
    updateAngleDeg(scenario.rig, tracker);
  }
  expect(scenario.state.appliedAngularDegPerSec).toBe(ROTATION_MAX_DEG_PER_SEC);
  return updateAngleDeg(scenario.rig, tracker);
}

beforeAll(async () => {
  api = await loadRapier();
});

describe("N6 回転慣性 実シミュレーション", () => {
  it("解放後も回転を続け0.15秒で約300度毎秒になり0.30秒で約90度惰走して止まる", () => {
    const scenario = createRig(airConfig());
    try {
      const tracker = createAngleTracker(scenario.rig);
      const releaseAngleDeg = accelerateToMax(scenario, tracker);

      let omegaAtHalf = Number.NaN;
      let stepsToStop = -1;
      let extraAngleDeg = Number.NaN;
      for (let stepIndex = 1; stepIndex <= 80; stepIndex += 1) {
        step(scenario, NONE);
        const angleDeg = updateAngleDeg(scenario.rig, tracker);
        if (stepIndex === 18) {
          omegaAtHalf = scenario.state.appliedAngularDegPerSec;
        }
        if (scenario.state.appliedAngularDegPerSec === 0 && stepsToStop < 0) {
          stepsToStop = stepIndex;
          extraAngleDeg = angleDeg - releaseAngleDeg;
          break;
        }
      }

      expect(omegaAtHalf).toBeGreaterThan(300 * 0.9);
      expect(omegaAtHalf).toBeLessThan(300 * 1.1);
      expect(stepsToStop).toBeGreaterThan(0);
      expect(Math.abs(stepsToStop * FIXED_STEP_SEC - 0.3)).toBeLessThanOrEqual(
        FIXED_STEP_SEC + 1e-9,
      );
      expect(extraAngleDeg).toBeGreaterThan(90 * 0.85);
      expect(extraAngleDeg).toBeLessThan(90 * 1.15);
    } finally {
      scenario.rig.destroy();
    }
  });

  it("逆入力は0.30秒で0を通過し0.48秒で-600へ単調に巻き上げる", () => {
    const scenario = createRig(airConfig());
    try {
      const tracker = createAngleTracker(scenario.rig);
      accelerateToMax(scenario, tracker);

      const omegas: Array<number> = [];
      let zeroCrossStep = -1;
      let reachNegMaxStep = -1;
      for (let stepIndex = 1; stepIndex <= 90; stepIndex += 1) {
        step(scenario, HOLD_LEFT);
        const omega = scenario.state.appliedAngularDegPerSec;
        omegas.push(omega);
        if (zeroCrossStep < 0 && omega <= 0) {
          zeroCrossStep = stepIndex;
        }
        if (reachNegMaxStep < 0 && omega === -ROTATION_MAX_DEG_PER_SEC) {
          reachNegMaxStep = stepIndex;
        }
        if (reachNegMaxStep > 0 && stepIndex > reachNegMaxStep) {
          break;
        }
      }

      expect(omegas[17]).toBeGreaterThan(300 * 0.9);
      expect(omegas[17]).toBeLessThan(300 * 1.1);
      expect(omegas[0]).toBeCloseTo(
        ROTATION_MAX_DEG_PER_SEC -
          ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * FIXED_STEP_SEC,
        4,
      );
      for (let i = 1; i < omegas.length; i += 1) {
        expect(omegas[i]).toBeLessThanOrEqual(omegas[i - 1]);
      }
      expect(zeroCrossStep).toBeGreaterThan(0);
      expect(
        Math.abs(zeroCrossStep * FIXED_STEP_SEC - 0.3),
      ).toBeLessThanOrEqual(FIXED_STEP_SEC + 1e-9);
      expect(reachNegMaxStep).toBeGreaterThan(zeroCrossStep);
      const windupSec = (reachNegMaxStep - zeroCrossStep) * FIXED_STEP_SEC;
      expect(Math.abs(windupSec - 0.18)).toBeLessThanOrEqual(
        FIXED_STEP_SEC + 1e-9,
      );
      expect(
        Math.abs(
          reachNegMaxStep * FIXED_STEP_SEC -
            (0.3 + ROTATION_MAX_DEG_PER_SEC / ROTATION_ACCEL_DEG_PER_SEC2),
        ),
      ).toBeLessThanOrEqual(FIXED_STEP_SEC + 1e-9);
    } finally {
      scenario.rig.destroy();
    }
  });

  it("壁へ向かうスティック接触は角速度を0にし壁から離れる接触は0にしない", () => {
    const intoWall = createRig(wallConfig());
    const awayFromWall = createRig(wallConfig());
    try {
      intoWall.rig.world.step();
      awayFromWall.rig.world.step();
      expect(intoWall.rig.contactNormals().length).toBeGreaterThan(0);
      expect(awayFromWall.rig.contactNormals().length).toBeGreaterThan(0);

      intoWall.state.tipWasGrounded = true;
      intoWall.state.appliedAngularDegPerSec = 300;
      intoWall.rig.setKinematics({ x: 1, y: 0 }, 300);
      step(intoWall, NONE);
      expect(intoWall.state.appliedAngularDegPerSec).toBe(0);

      awayFromWall.state.tipWasGrounded = true;
      awayFromWall.state.appliedAngularDegPerSec = 300;
      awayFromWall.rig.setKinematics({ x: -1, y: 0 }, 300);
      step(awayFromWall, NONE);
      expect(awayFromWall.state.appliedAngularDegPerSec).toBeCloseTo(
        300 - ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * FIXED_STEP_SEC,
        4,
      );
      expect(awayFromWall.state.appliedAngularDegPerSec).toBeGreaterThan(0);
    } finally {
      intoWall.rig.destroy();
      awayFromWall.rig.destroy();
    }
  });
});
