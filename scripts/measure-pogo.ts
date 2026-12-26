import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.endsWith(".wasm?url&inline")) {
      return nextResolve(specifier, context);
    }
    const file = new URL(specifier.split("?")[0], context.parentURL);
    const dataUrl = `data:application/wasm;base64,${readFileSync(file, "base64")}`;
    return {
      shortCircuit: true,
      url: `data:text/javascript,export default ${encodeURIComponent(JSON.stringify(dataUrl))}`,
    };
  },
});

const constants = await import("../src/lib/pogo/constants");
const { stepPogo } = await import("../src/lib/pogo/cycle");
const { loadPhysics } = await import("../src/lib/pogo/physics-load");
const { createPogoWorld } = await import("../src/lib/pogo/pogo-world");
const { createSimulationState } =
  await import("../src/lib/pogo/simulate-state");
const { defaultTunables } = await import("../src/lib/pogo/tune");

const { BODY_TO_TIP_PX, FIXED_STEP_MS, REPORT_PX_PER_M, TIP_RADIUS } =
  constants;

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
const NONE: PogoInput = { jump: false, left: false, right: false };
const HOLD: PogoInput = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 4000, maxY: 3500, minX: -4000, minY: -4000 };
const RUNS = 3;

const api = await loadPhysics();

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

function measureCycleMs(input: PogoInput): number {
  const scenario = createRig(0);
  try {
    let prevGrounded = false;
    let started = false;
    let tookOff = false;
    let elapsedMs = 0;
    for (let stepIndex = 0; stepIndex < 2000; stepIndex += 1) {
      step(scenario, input);
      const grounded = scenario.state.phase !== "air";
      if (!started && grounded) {
        started = true;
        elapsedMs = FIXED_STEP_MS;
      } else if (started) {
        elapsedMs += FIXED_STEP_MS;
      }
      if (started && !grounded) {
        tookOff = true;
      }
      if (tookOff && !prevGrounded && grounded) {
        return elapsedMs - FIXED_STEP_MS;
      }
      prevGrounded = grounded;
    }
    return Number.NaN;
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

function steerAngleInput(angleDeg: number, targetDeg: number): PogoInput {
  const error = angleDeg - targetDeg;
  if (Math.abs(error) <= 2.5) {
    return HOLD;
  }
  return error > 0
    ? { jump: true, left: true, right: false }
    : { jump: true, left: false, right: true };
}

function runRepeatedBoosts(dropM: number, count: number): Array<number> {
  const scenario = createRig(dropM);
  try {
    const tracker = createAngleTracker(scenario);
    const apexes: Array<number> = [];
    let boostIndex = 0;
    let launched = false;
    let minY = Number.POSITIVE_INFINITY;
    let prevPhase = scenario.state.phase;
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
  const repeatedBoosts85 = runRepeatedBoosts(85, 5);
  return {
    chargedCycleMs: measureCycleMs(HOLD),
    fall85M: dropApexM(85),
    flat5M: steady,
    flatM: steady[0],
    repeatedBoosts85,
    unchargedCycleMs: measureCycleMs(NONE),
  };
});

const output = {
  cyclesMs: {
    charged: summarize(heightRuns.map((run) => run.chargedCycleMs)),
    uncharged: summarize(heightRuns.map((run) => run.unchargedCycleMs)),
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
    fall85: summarize(heightRuns.map((run) => run.fall85M)),
    flat: summarize(heightRuns.map((run) => run.flatM)),
    repeatedBoosts85: heightRuns[0].repeatedBoosts85,
  },
  runs: RUNS,
  stepMs: FIXED_STEP_MS,
};

process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
