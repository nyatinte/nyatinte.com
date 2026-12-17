import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  BOOST_MIN_APEX_M,
  BOOST_REBOUND_HEIGHT_RATIO,
  CHARGED_APEX_M,
  NORMAL_REBOUND_HEIGHT_RATIO,
  REPORT_PX_PER_M,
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
type RepeatedBoostResult = {
  readonly apexes: Array<number>;
  readonly boostLaunchCount: number;
  readonly sawOuch: boolean;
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

function steerAngleInput(angleDeg: number, targetDeg: number): PogoInput {
  const error = angleDeg - targetDeg;
  if (Math.abs(error) <= 2.5) {
    return HOLD;
  }
  return error > 0
    ? { jump: true, left: true, right: false }
    : { jump: true, left: false, right: true };
}

function runRepeatedBoostsInPlace(
  dropM: number,
  count: number,
): RepeatedBoostResult {
  const scenario = createRig(dropM);
  try {
    const tracker = createAngleTracker(scenario);
    const apexes: Array<number> = [];
    let prevPhase = scenario.state.phase;
    let boostIndex = 0;
    let launched = false;
    let sawOuch = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 16_000; stepIndex += 1) {
      let input = HOLD;
      if (scenario.state.phase === "air") {
        input = steerAngleInput(
          (tracker.unwrappedRad * 180) / Math.PI,
          360 * (boostIndex + 1),
        );
      }
      step(scenario, input);
      updateAngleDeg(scenario, tracker);
      if (scenario.state.ouchFlashRemainingMs > 0) {
        sawOuch = true;
      }
      if (prevPhase === "charging" && scenario.state.phase === "air") {
        boostIndex += 1;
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
          return {
            apexes,
            boostLaunchCount: scenario.state.boostLaunchCount,
            sawOuch,
          };
        }
      }
      prevPhase = scenario.state.phase;
    }
    return {
      apexes,
      boostLaunchCount: scenario.state.boostLaunchCount,
      sawOuch,
    };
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

function runBoostedDropApexM(dropM: number): DropResult {
  const scenario = createRig(dropM);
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
        input = steerAngleInput((tracker.unwrappedRad * 180) / Math.PI, 360);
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

function runReverseKeepApexM(dropM: number): ReverseResult {
  const scenario = createRig(dropM);
  try {
    const tracker = createAngleTracker(scenario);
    let reachedOverturn = false;
    let reversed = false;
    let boostReadyAtLanding = false;
    let boostReadyAfterLaunch = true;
    let prevPhase = scenario.state.phase;
    let sawLanding = false;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 8000; stepIndex += 1) {
      let input = HOLD;
      const angleDeg = (tracker.unwrappedRad * 180) / Math.PI;
      if (!launched && !reachedOverturn) {
        input = { jump: true, left: false, right: true };
        if (scenario.state.boostState.ready && angleDeg >= 390) {
          reachedOverturn = true;
        }
      } else if (!launched) {
        const nextInput = steerAngleInput(angleDeg, 360);
        if (nextInput.left) {
          reversed = true;
        }
        input = nextInput;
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

describe("S4 ブースト分離と収束", () => {
  it("S4 ブースト収束 同じ場所での5回連続ブーストが上限なく伸びず一定高さへ収束する", () => {
    const dropM = 85;
    const result = runRepeatedBoostsInPlace(dropM, 5);
    expect(result.sawOuch).toBe(false);
    expect(result.boostLaunchCount).toBe(5);
    expect(result.apexes).toHaveLength(5);
    for (let index = 0; index < result.apexes.length; index += 1) {
      const apexM = result.apexes[index];
      const expected = dropM * BOOST_REBOUND_HEIGHT_RATIO ** (index + 1);
      const label = `apexes=${result.apexes.join(",")}`;
      expect(apexM, label).toBeGreaterThanOrEqual(
        Math.max(BOOST_MIN_APEX_M, expected * 0.85),
      );
      expect(apexM, label).toBeLessThanOrEqual(expected * 1.15);
      if (index > 0) {
        expect(apexM, label).toBeLessThanOrEqual(
          result.apexes[index - 1] + 0.5,
        );
      }
    }
    expect(result.apexes[4]).toBeLessThan(result.apexes[0]);
  });

  it("S4 ブースト収束 最小到達高付近からの連続ブーストがBOOST_MIN_APEX_Mへ収束する", () => {
    const result = runRepeatedBoostsInPlace(BOOST_MIN_APEX_M, 5);
    expect(result.sawOuch).toBe(false);
    expect(result.boostLaunchCount).toBe(5);
    expect(result.apexes).toHaveLength(5);
    const tail = result.apexes.slice(-3);
    for (const apexM of tail) {
      expect(
        Math.abs(apexM - BOOST_MIN_APEX_M),
        `apexes=${result.apexes.join(",")}`,
      ).toBeLessThan(0.5);
    }
    expect(Math.max(...tail) - Math.min(...tail)).toBeLessThan(0.5);
    expect(result.apexes[4]).toBeLessThan(result.apexes[0]);
  });

  it("S4 ブースト分離 平地の無ブースト5連続ホップが5mで安定する", () => {
    const apexes = runFlatSteadyHops(5);
    expect(apexes).toHaveLength(5);
    for (const apexM of apexes) {
      expect(
        Math.abs(apexM - CHARGED_APEX_M),
        `apexes=${apexes.join(",")}`,
      ).toBeLessThanOrEqual(0.4);
    }
    expect(Math.max(...apexes) - Math.min(...apexes)).toBeLessThanOrEqual(0.4);
  });

  it("S4 ブースト分離 85m落下は無ブーストで減衰しブーストで約85mへ戻る", () => {
    const dropM = 85;
    const unboosted = dropApexM(dropM, HOLD);
    const boosted = runBoostedDropApexM(dropM);
    expect(unboosted).toBeGreaterThan(dropM * NORMAL_REBOUND_HEIGHT_RATIO - 3);
    expect(unboosted).toBeLessThan(dropM * NORMAL_REBOUND_HEIGHT_RATIO + 3);
    expect(boosted.boostReadyAtLanding).toBe(true);
    expect(boosted.apexM).toBeGreaterThan(
      dropM * BOOST_REBOUND_HEIGHT_RATIO * 0.92,
    );
    expect(boosted.apexM).toBeLessThan(
      dropM * BOOST_REBOUND_HEIGHT_RATIO * 1.05,
    );
  });

  it("S4 ブースト分離 285度後に逆回転しても着地でブーストを維持する", () => {
    const dropM = 120;
    const result = runReverseKeepApexM(dropM);
    expect(result.reversed).toBe(true);
    expect(result.boostReadyAtLanding).toBe(true);
    expect(result.boostReadyAfterLaunch).toBe(false);
    expect(result.apexM).toBeGreaterThan(
      dropM * BOOST_REBOUND_HEIGHT_RATIO * 0.92,
    );
    expect(result.apexM).toBeLessThan(
      dropM * BOOST_REBOUND_HEIGHT_RATIO * 1.05,
    );
  });
});
