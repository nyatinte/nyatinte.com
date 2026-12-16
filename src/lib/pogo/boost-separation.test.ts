import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  REPORT_PX_PER_M,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
  TIP_RADIUS,
} from "./constants";
import { stepPogo } from "./cycle";
import { loadRapier, type RapierApi } from "./rapier-load";
import { createPogoWorld, type PogoWorld } from "./rapier-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const PAD_Y = 300;
const BODY_Y = PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
type PogoInput = {
  readonly jump: boolean;
  readonly left: boolean;
  readonly right: boolean;
};
type DropResult = {
  readonly apexM: number;
  readonly boostReadyAtLanding: boolean;
};
type ReverseResult = DropResult & {
  readonly boostReadyAfterLaunch: boolean;
  readonly reversed: boolean;
};
const HOLD: PogoInput = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };

let api: RapierApi;

beforeAll(async () => {
  api = await loadRapier();
});

function flatConfig(dropM: number): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: { x: 200, y: PAD_Y - dropM * REPORT_PX_PER_M },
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

type Rig = {
  readonly config: PogoSimulationConfig;
  readonly rig: PogoWorld;
  readonly state: SimulationState;
};

function createRig(dropM: number): Rig {
  const config = flatConfig(dropM);
  return {
    config,
    rig: createPogoWorld(api, config),
    state: createSimulationState(),
  };
}

function step(scenario: Rig, input: PogoInput): void {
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

function createAngleTracker(scenario: Rig): AngleTracker {
  const wrapped = scenario.rig.torsoPose().angleRad;
  return { prevWrappedRad: wrapped, unwrappedRad: wrapped };
}

function updateAngleDeg(scenario: Rig, tracker: AngleTracker): number {
  const wrapped = scenario.rig.torsoPose().angleRad;
  const rawDelta = wrapped - tracker.prevWrappedRad;
  const delta = Math.atan2(Math.sin(rawDelta), Math.cos(rawDelta));
  tracker.unwrappedRad += delta;
  tracker.prevWrappedRad = wrapped;
  return (tracker.unwrappedRad * 180) / Math.PI;
}

function projectedStopAngleDeg(
  angleDeg: number,
  omegaDegPerSec: number,
): number {
  return (
    angleDeg +
    (omegaDegPerSec * Math.abs(omegaDegPerSec)) /
      (2 * ROTATION_RELEASE_DECEL_DEG_PER_SEC2)
  );
}

function steerAngleInput(
  angleDeg: number,
  targetDeg: number,
  omegaDegPerSec: number,
): PogoInput {
  const projected = projectedStopAngleDeg(angleDeg, omegaDegPerSec);
  const error = projected - targetDeg;
  if (Math.abs(error) <= 2 && Math.abs(omegaDegPerSec) <= 60) {
    return HOLD;
  }
  return error > 0
    ? { jump: true, left: true, right: false }
    : { jump: true, left: false, right: true };
}

function runFlatProgressionBoost(hops: number): Array<number> {
  const scenario = createRig(0);
  try {
    const tracker = createAngleTracker(scenario);
    const apexes: Array<number> = [];
    let flightIndex = 0;
    let minY = Number.POSITIVE_INFINITY;
    let prevPhase = scenario.state.phase;
    for (let stepIndex = 0; stepIndex < 6000; stepIndex += 1) {
      let input = HOLD;
      if (scenario.state.phase === "air" && flightIndex > 0) {
        input = steerAngleInput(
          (tracker.unwrappedRad * 180) / Math.PI,
          360 * flightIndex,
          scenario.state.appliedAngularDegPerSec,
        );
      }
      step(scenario, input);
      updateAngleDeg(scenario, tracker);
      if (prevPhase === "charging" && scenario.state.phase === "air") {
        flightIndex += 1;
        minY = Number.POSITIVE_INFINITY;
      }
      if (scenario.state.phase === "air" && flightIndex > 0) {
        minY = Math.min(minY, scenario.rig.torsoPose().y);
      }
      if (
        prevPhase === "air" &&
        scenario.state.phase === "charging" &&
        flightIndex > 0 &&
        Number.isFinite(minY)
      ) {
        apexes.push((BODY_Y - minY) / REPORT_PX_PER_M);
        if (apexes.length >= hops) {
          return apexes;
        }
      }
      prevPhase = scenario.state.phase;
    }
    return apexes;
  } finally {
    scenario.rig.destroy();
  }
}

function runFlatSteadyHops(count: number): Array<number> {
  const scenario = createRig(0);
  try {
    const apexes: Array<number> = [];
    let prevPhase = scenario.state.phase;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 6000; stepIndex += 1) {
      step(scenario, HOLD);
      if (prevPhase === "charging" && scenario.state.phase === "air") {
        launched = true;
        minY = Number.POSITIVE_INFINITY;
      }
      if (launched && scenario.state.phase === "air") {
        minY = Math.min(minY, scenario.rig.torsoPose().y);
      }
      if (
        launched &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        apexes.push((BODY_Y - minY) / REPORT_PX_PER_M);
        launched = false;
        if (apexes.length >= count) {
          return apexes;
        }
      }
      prevPhase = scenario.state.phase;
    }
    return apexes;
  } finally {
    scenario.rig.destroy();
  }
}

function dropApexM(dropM: number, input: typeof HOLD): number {
  const scenario = createRig(dropM);
  try {
    let prevPhase = scenario.state.phase;
    let sawLanding = false;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 8000; stepIndex += 1) {
      step(scenario, input);
      if (prevPhase === "air" && scenario.state.phase === "charging") {
        sawLanding = true;
      }
      if (
        sawLanding &&
        prevPhase === "charging" &&
        scenario.state.phase === "air"
      ) {
        launched = true;
        minY = Number.POSITIVE_INFINITY;
      }
      if (launched && scenario.state.phase === "air") {
        minY = Math.min(minY, scenario.rig.torsoPose().y);
      }
      if (
        launched &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        return (BODY_Y - minY) / REPORT_PX_PER_M;
      }
      prevPhase = scenario.state.phase;
    }
    return Number.NaN;
  } finally {
    scenario.rig.destroy();
  }
}

function runBoostedDropApexM(): DropResult {
  const scenario = createRig(75);
  try {
    const tracker = createAngleTracker(scenario);
    let boostReadyAtLanding = false;
    let prevPhase = scenario.state.phase;
    let sawLanding = false;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 8000; stepIndex += 1) {
      let input = HOLD;
      if (!launched) {
        input = steerAngleInput(
          (tracker.unwrappedRad * 180) / Math.PI,
          360,
          scenario.state.appliedAngularDegPerSec,
        );
      }
      step(scenario, input);
      updateAngleDeg(scenario, tracker);
      if (
        !sawLanding &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        sawLanding = true;
        boostReadyAtLanding = scenario.state.boostState.ready;
      }
      if (
        sawLanding &&
        prevPhase === "charging" &&
        scenario.state.phase === "air"
      ) {
        launched = true;
        minY = Number.POSITIVE_INFINITY;
      }
      if (launched && scenario.state.phase === "air") {
        minY = Math.min(minY, scenario.rig.torsoPose().y);
      }
      if (
        launched &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        return {
          apexM: (BODY_Y - minY) / REPORT_PX_PER_M,
          boostReadyAtLanding,
        };
      }
      prevPhase = scenario.state.phase;
    }
    return { apexM: Number.NaN, boostReadyAtLanding };
  } finally {
    scenario.rig.destroy();
  }
}

function runReverseKeepApexM(): ReverseResult {
  const scenario = createRig(75);
  try {
    const tracker = createAngleTracker(scenario);
    let reversed = false;
    let boostReadyAtLanding = false;
    let boostReadyAfterLaunch = true;
    let prevPhase = scenario.state.phase;
    let sawLanding = false;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 8000; stepIndex += 1) {
      let input = HOLD;
      if (!launched && !scenario.state.boostState.ready) {
        input = { jump: true, left: false, right: true };
      } else if (!launched) {
        const omega = scenario.state.appliedAngularDegPerSec;
        if (omega < 0) {
          reversed = true;
        }
        input = steerAngleInput(
          (tracker.unwrappedRad * 180) / Math.PI,
          0,
          omega,
        );
      }
      step(scenario, input);
      updateAngleDeg(scenario, tracker);
      if (
        !sawLanding &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        sawLanding = true;
        boostReadyAtLanding = scenario.state.boostState.ready;
      }
      if (
        sawLanding &&
        prevPhase === "charging" &&
        scenario.state.phase === "air"
      ) {
        launched = true;
        boostReadyAfterLaunch = scenario.state.boostState.ready;
        minY = Number.POSITIVE_INFINITY;
      }
      if (launched && scenario.state.phase === "air") {
        minY = Math.min(minY, scenario.rig.torsoPose().y);
      }
      if (
        launched &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        return {
          apexM: (BODY_Y - minY) / REPORT_PX_PER_M,
          boostReadyAfterLaunch,
          boostReadyAtLanding,
          reversed,
        };
      }
      prevPhase = scenario.state.phase;
    }
    return {
      apexM: Number.NaN,
      boostReadyAfterLaunch,
      boostReadyAtLanding,
      reversed,
    };
  } finally {
    scenario.rig.destroy();
  }
}

describe("S4 ブースト分離と落下較正", () => {
  it("S4 ブースト分離 平地の無ブースト5m単発ブースト7m連続ブースト10mになる", () => {
    const steady = runFlatSteadyHops(1);
    const flights = runFlatProgressionBoost(3);
    expect(steady[0]).toBeGreaterThan(5 - 0.4);
    expect(steady[0]).toBeLessThan(5 + 0.4);
    expect(flights[0]).toBeGreaterThan(5 - 0.4);
    expect(flights[0]).toBeLessThan(5 + 0.4);
    expect(flights[1]).toBeGreaterThan(7 - 0.5);
    expect(flights[1]).toBeLessThan(7 + 0.5);
    expect(flights[2]).toBeGreaterThan(10 - 0.8);
    expect(flights[2]).toBeLessThan(10 + 0.8);
  });

  it("S4 ブースト分離 平地の無ブースト5連続ホップが5mで安定する", () => {
    const apexes = runFlatSteadyHops(5);
    expect(apexes).toHaveLength(5);
    for (const apexM of apexes) {
      expect(
        Math.abs(apexM - 5),
        `apexes=${apexes.join(",")}`,
      ).toBeLessThanOrEqual(0.4);
    }
    expect(Math.max(...apexes) - Math.min(...apexes)).toBeLessThanOrEqual(0.4);
  });

  it("S4 ブースト分離 75m落下は無ブースト49mブースト300BP上限57mへ反発する", () => {
    const unboosted = dropApexM(75, HOLD);
    const boosted = runBoostedDropApexM();
    expect(unboosted).toBeGreaterThan(49 - 2);
    expect(unboosted).toBeLessThan(49 + 2);
    expect(boosted.boostReadyAtLanding).toBe(true);
    expect(boosted.apexM).toBeGreaterThan(57 - 2);
    expect(boosted.apexM).toBeLessThan(57 + 2);
  });

  it("S4 ブースト分離 285度後に逆回転しても着地でブーストを維持する", () => {
    const result = runReverseKeepApexM();
    expect(result.reversed).toBe(true);
    expect(result.boostReadyAtLanding).toBe(true);
    expect(result.boostReadyAfterLaunch).toBe(false);
    expect(result.apexM).toBeGreaterThan(57 - 2);
    expect(result.apexM).toBeLessThan(57 + 2);
  });
});
