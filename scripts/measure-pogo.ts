import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@dimforge/rapier2d") {
      return {
        shortCircuit: true,
        url: new URL(
          "../node_modules/@dimforge/rapier2d/rapier.js",
          import.meta.url,
        ).href,
      };
    }
    return nextResolve(specifier, context);
  },
});

const constants = await import("../src/lib/pogo/constants");
const { stepPogo } = await import("../src/lib/pogo/cycle");
const { computeBoostPower, computeLaunchBp } =
  await import("../src/lib/pogo/launch");
const { loadRapier } = await import("../src/lib/pogo/rapier-load");
const { createPogoWorld } = await import("../src/lib/pogo/rapier-world");
const { createSimulationState } =
  await import("../src/lib/pogo/simulate-state");
const { defaultTunables } = await import("../src/lib/pogo/tune");

const {
  BODY_TO_TIP_PX,
  BOOST_POWER_COEFFICIENT,
  BOOST_POWER_EXPONENT,
  BP_SPEED_UNITS_PER_M_PER_SEC,
  FIXED_STEP_MS,
  REPORT_PX_PER_M,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
  TIP_RADIUS,
} = constants;

type PogoInput = {
  readonly jump: boolean;
  readonly left: boolean;
  readonly right: boolean;
};
type Point2D = { readonly x: number; readonly y: number };
type ConfiguredTerrain = {
  readonly closed: boolean;
  readonly points: Array<Point2D>;
};
type SimulationConfig = {
  readonly goalZone: {
    readonly maxX: number;
    readonly maxY: number;
    readonly minX: number;
    readonly minY: number;
  };
  readonly spawn: Point2D;
  readonly stageBounds: {
    readonly maxX: number;
    readonly maxY: number;
    readonly minX: number;
    readonly minY: number;
  };
  readonly terrain: Array<ConfiguredTerrain>;
};

const PAD_Y = 300;
const BODY_Y = PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
const HOLD: PogoInput = { jump: true, left: false, right: false };
const HOLD_RIGHT: PogoInput = { jump: true, left: false, right: true };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };
const RUNS = 3;
const EGG_TILT_STEPS = 6;

const api = await loadRapier();

function flatConfig(dropM: number): SimulationConfig {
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

function createRig(dropM: number) {
  const config = flatConfig(dropM);
  return {
    config,
    rig: createPogoWorld(api, config),
    state: createSimulationState(),
  };
}

type Rig = ReturnType<typeof createRig>;

function step(scenario: Rig, input: PogoInput): void {
  stepPogo(
    scenario.rig,
    scenario.config,
    scenario.state,
    input,
    defaultTunables(),
  );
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

type AngleTracker = { prevWrappedRad: number; unwrappedRad: number };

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

function steerAngleInput(
  angleDeg: number,
  targetDeg: number,
  omegaDegPerSec: number,
): PogoInput {
  const projected =
    angleDeg +
    (omegaDegPerSec * Math.abs(omegaDegPerSec)) /
      (2 * ROTATION_RELEASE_DECEL_DEG_PER_SEC2);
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

function dropApexM(dropM: number): number {
  const scenario = createRig(dropM);
  try {
    let prevPhase = scenario.state.phase;
    let sawLanding = false;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let stepIndex = 0; stepIndex < 8000; stepIndex += 1) {
      step(scenario, HOLD);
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

function runBoostedDropApexM(): number {
  const scenario = createRig(75);
  try {
    const tracker = createAngleTracker(scenario);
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

function findFirstLandingStep(): number {
  const scenario = createRig(0);
  try {
    let prevPhase = scenario.state.phase;
    let tookOff = false;
    for (let stepIndex = 0; stepIndex < 2000; stepIndex += 1) {
      step(scenario, HOLD);
      if (prevPhase === "charging" && scenario.state.phase === "air") {
        tookOff = true;
      }
      if (
        tookOff &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        return stepIndex;
      }
      prevPhase = scenario.state.phase;
    }
    return Number.NaN;
  } finally {
    scenario.rig.destroy();
  }
}

type EggJumpResult = {
  readonly apexM: number;
  readonly bpFall: number;
  readonly bpTotal: number;
  readonly horizontalSpeedMps: number;
  readonly impactSpeedMps: number;
  readonly landingAngleDeg: number;
  readonly ouch: boolean;
};

function measureEggJump(tiltSteps: number): EggJumpResult {
  const landingStep = findFirstLandingStep();
  const scenario = createRig(0);
  try {
    let prevPhase = scenario.state.phase;
    let tookOff = false;
    let landed = false;
    let reboundLaunched = false;
    let minY = Number.POSITIVE_INFINITY;
    let impactSpeedPxPerSec = 0;
    let horizontalSpeedMps = 0;
    let landingAngleDeg = Number.NaN;
    let ouch = false;
    let apexM = Number.NaN;
    for (let stepIndex = 0; stepIndex < 3000; stepIndex += 1) {
      const tilting =
        stepIndex > landingStep - tiltSteps && stepIndex <= landingStep;
      const input = tilting ? HOLD_RIGHT : HOLD;
      step(scenario, input);
      if (scenario.state.ouchFlashRemainingMs > 0) {
        ouch = true;
      }
      if (prevPhase === "charging" && scenario.state.phase === "air") {
        tookOff = true;
      }
      if (
        tookOff &&
        !landed &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        landed = true;
        impactSpeedPxPerSec = scenario.state.impactSpeedPxPerSec;
        landingAngleDeg = (scenario.rig.torsoPose().angleRad * 180) / Math.PI;
        const velocity = scenario.rig.torsoBody.linvel();
        horizontalSpeedMps = velocity.x;
      }
      if (
        landed &&
        prevPhase === "charging" &&
        scenario.state.phase === "air"
      ) {
        reboundLaunched = true;
        minY = Number.POSITIVE_INFINITY;
      }
      if (reboundLaunched && scenario.state.phase === "air") {
        minY = Math.min(minY, scenario.rig.torsoPose().y);
      }
      if (
        reboundLaunched &&
        prevPhase === "air" &&
        scenario.state.phase === "charging"
      ) {
        apexM = (BODY_Y - minY) / REPORT_PX_PER_M;
        break;
      }
      prevPhase = scenario.state.phase;
    }
    return {
      apexM,
      bpFall: computeBoostPower(impactSpeedPxPerSec),
      bpTotal: computeLaunchBp({
        boosted: false,
        consecutiveBoost: false,
        impactSpeedPxPerSec,
      }),
      horizontalSpeedMps: Math.abs(horizontalSpeedMps),
      impactSpeedMps: impactSpeedPxPerSec / REPORT_PX_PER_M,
      landingAngleDeg,
      ouch,
    };
  } finally {
    scenario.rig.destroy();
  }
}

type NumericSummary = {
  readonly mean: number;
  readonly spread: number;
  readonly values: Array<number>;
};

function summarize(values: Array<number>): NumericSummary {
  return {
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    spread: Math.max(...values) - Math.min(...values),
    values,
  };
}

const heightRuns = Array.from({ length: RUNS }, () => {
  const steady = runFlatSteadyHops(5);
  const progression = runFlatProgressionBoost(3);
  return {
    chainedBoostM: progression[2],
    fall75M: dropApexM(75),
    flat5M: steady,
    flatM: steady[0],
    singleBoostM: progression[1],
    boosted75M: runBoostedDropApexM(),
  };
});
const eggRuns = Array.from({ length: RUNS }, () =>
  measureEggJump(EGG_TILT_STEPS),
);
const requiredImpactSpeedFor150Bp =
  Math.pow(150 / BOOST_POWER_COEFFICIENT, 1 / BOOST_POWER_EXPONENT) /
  BP_SPEED_UNITS_PER_M_PER_SEC;

const output = {
  eggJump: {
    requiredImpactSpeedFor150Bp,
    runs: eggRuns,
    setup: `flat held hop, sideways tilt for last ${EGG_TILT_STEPS} steps before first landing`,
    summary: {
      apexM: summarize(eggRuns.map((run) => run.apexM)),
      bpFall: summarize(eggRuns.map((run) => run.bpFall)),
      bpTotal: summarize(eggRuns.map((run) => run.bpTotal)),
      horizontalSpeedMps: summarize(
        eggRuns.map((run) => run.horizontalSpeedMps),
      ),
      impactSpeedMps: summarize(eggRuns.map((run) => run.impactSpeedMps)),
    },
  },
  flat5: {
    runs: heightRuns.map((run) => run.flat5M),
    spread: Math.max(
      ...heightRuns.flatMap((run) =>
        run.flat5M.map(
          (value) => Math.max(...run.flat5M) - Math.min(...run.flat5M),
        ),
      ),
    ),
  },
  heights: {
    boosted75: summarize(heightRuns.map((run) => run.boosted75M)),
    chainedBoost: summarize(heightRuns.map((run) => run.chainedBoostM)),
    fall75: summarize(heightRuns.map((run) => run.fall75M)),
    flat: summarize(heightRuns.map((run) => run.flatM)),
    singleBoost: summarize(heightRuns.map((run) => run.singleBoostM)),
  },
  runs: RUNS,
  stepMs: FIXED_STEP_MS,
};

process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
