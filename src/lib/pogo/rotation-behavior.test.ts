import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  BOOST_POWER_NORMAL_FLOOR,
  FIXED_STEP_MS,
  FIXED_STEP_SEC,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
  PLANTED_LEAN_MAX_DEG,
  TIP_RADIUS,
} from "./constants";
import { stepPogo } from "./cycle";
import { apexPxFromBp } from "./launch";
import { loadRapier } from "./rapier-load";
import { createPogoWorld } from "./rapier-world";
import { createPogoSimulation } from "./simulate";
import { createSimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const PAD_Y = 300;
const PAD_BODY_Y = PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
const SPAWN = { x: 200, y: PAD_Y };
const KEYBOARD_SPAWN = { x: 0, y: PAD_Y };
const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 80, minY: -4000 };
const KEYBOARD_STAGE_BOUNDS = {
  maxX: 4000,
  maxY: 1980,
  minX: -4000,
  minY: -4000,
};
const ROTATION_LEAD_MS = 120;
const ROTATION_HOLD_AFTER_TAKEOFF_MS = 460;
const MIN_ROTATION_MARGIN = 0.15;

function config(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: SPAWN,
    stageBounds: STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: 0, y: PAD_Y },
          { x: 800, y: PAD_Y },
        ],
      },
    ],
  };
}

function keyboardConfig(): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: KEYBOARD_SPAWN,
    stageBounds: KEYBOARD_STAGE_BOUNDS,
    terrain: [
      {
        closed: false,
        points: [
          { x: -3000, y: PAD_Y },
          { x: 3000, y: PAD_Y },
        ],
      },
    ],
  };
}

function signedAngleDeg(angleRad: number): number {
  const deg = (angleRad * 180) / Math.PI;
  const wrapped = ((deg % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

function keyboardInput(
  direction: "left" | "right",
  rotating: boolean,
): PogoInputState {
  return {
    jump: true,
    left: direction === "left" && rotating,
    right: direction === "right" && rotating,
  };
}

async function measureContactTakeoffStep(): Promise<number> {
  const sim = await createPogoSimulation(keyboardConfig());
  try {
    let phase: "start" | "air" | "landed" = "start";
    for (let step = 0; step < 400; step += 1) {
      const snapshot = sim.step(FIXED_STEP_MS, HOLD);
      if (!snapshot.grounded) {
        if (phase === "landed") {
          return step;
        }
        phase = "air";
      } else if (phase === "air") {
        phase = "landed";
      }
    }
    throw new Error("contact takeoff not found");
  } finally {
    sim.destroy();
  }
}

type KeyboardBoostResult = {
  readonly apexPx: number;
  readonly boostedLaunch: boolean;
  readonly boostReadyAfterLaunch: boolean;
  readonly contactOuch: boolean;
  readonly landingAlignDeg: number;
  readonly landingMs: number;
  readonly landingReady: boolean;
  readonly landingStep: number;
  readonly ouchBeforeLaunch: boolean;
  readonly readyMs: number;
  readonly releaseStep: number;
  readonly rotationStartMs: number;
};

async function runKeyboardBoost(
  direction: "left" | "right",
): Promise<KeyboardBoostResult> {
  const takeoffStep = await measureContactTakeoffStep();
  const rotationStartStep =
    takeoffStep - Math.round(ROTATION_LEAD_MS / FIXED_STEP_MS);
  const releaseStep =
    takeoffStep + Math.round(ROTATION_HOLD_AFTER_TAKEOFF_MS / FIXED_STEP_MS);
  const sim = await createPogoSimulation(keyboardConfig());
  try {
    let prevGrounded = true;
    let landings = 0;
    let tookOff = false;
    let contactOuch = false;
    let ouchBeforeLaunch = false;
    let readyMs = Number.NaN;
    let prevReady = false;
    let readyBeforeLaunch = false;
    let landingStep = -1;
    let landingMs = Number.NaN;
    let landingAlignDeg = Number.NaN;
    let landingReady = false;
    let launchMs = Number.NaN;
    let boostedLaunch = false;
    let boostReadyAfterLaunch = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let step = 0; step < 700; step += 1) {
      const elapsedMs = (step + 1) * FIXED_STEP_MS;
      const rotating = step >= rotationStartStep && step <= releaseStep;
      const snapshot = sim.step(
        FIXED_STEP_MS,
        keyboardInput(direction, rotating),
      );
      if (snapshot.ouch) {
        if (!tookOff) {
          contactOuch = true;
        }
        if (!boostedLaunch) {
          ouchBeforeLaunch = true;
        }
      }
      if (snapshot.boostReady && !prevReady && Number.isNaN(readyMs)) {
        readyMs = elapsedMs;
      }
      if (snapshot.boostReady) {
        readyBeforeLaunch = true;
      }
      prevReady = snapshot.boostReady;
      if (snapshot.grounded && !prevGrounded) {
        landings += 1;
        if (tookOff && landingStep < 0) {
          landingStep = step;
          landingMs = elapsedMs;
          landingAlignDeg = signedAngleDeg(snapshot.body.angleRad);
          landingReady = snapshot.boostReady;
        } else if (boostedLaunch) {
          break;
        }
      } else if (!snapshot.grounded && prevGrounded) {
        if (!tookOff) {
          if (landings === 1) {
            tookOff = true;
          }
        } else if (landingStep >= 0 && !boostedLaunch) {
          boostedLaunch =
            readyBeforeLaunch &&
            !snapshot.boostReady &&
            !snapshot.ouch &&
            step - landingStep >= 24;
          boostReadyAfterLaunch = snapshot.boostReady;
          launchMs = elapsedMs;
          minY = snapshot.body.y;
        }
      }
      if (boostedLaunch) {
        minY = Math.min(minY, snapshot.body.y);
      }
      prevGrounded = snapshot.grounded;
    }
    expect(Number.isFinite(landingMs), direction).toBe(true);
    expect(Number.isFinite(launchMs), direction).toBe(true);
    return {
      apexPx: PAD_BODY_Y - minY,
      boostedLaunch,
      boostReadyAfterLaunch,
      contactOuch,
      landingAlignDeg,
      landingMs,
      landingReady,
      landingStep,
      ouchBeforeLaunch,
      readyMs,
      releaseStep,
      rotationStartMs: (rotationStartStep + 1) * FIXED_STEP_MS,
    };
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadRapier();
});

describe("R2 キーボードブースト", () => {
  it("R2 キーボードでブーストできる", async () => {
    for (const direction of ["right", "left"] as const) {
      const result = await runKeyboardBoost(direction);
      expect(result.contactOuch, direction).toBe(false);
      expect(result.ouchBeforeLaunch, direction).toBe(false);
      expect(result.releaseStep, direction).toBeLessThan(result.landingStep);
      expect(result.landingReady, direction).toBe(true);
      expect(Math.abs(result.landingAlignDeg), direction).toBeLessThanOrEqual(
        PLANTED_LEAN_MAX_DEG,
      );
      expect(result.boostedLaunch, direction).toBe(true);
      expect(result.boostReadyAfterLaunch, direction).toBe(false);
      const rotationElapsedMs = result.readyMs - result.rotationStartMs;
      const rotationBudgetMs = result.landingMs - result.rotationStartMs;
      expect(rotationElapsedMs, direction).toBeLessThanOrEqual(
        rotationBudgetMs * (1 - MIN_ROTATION_MARGIN),
      );
      expect(result.apexPx, direction).toBeGreaterThan(
        apexPxFromBp(BOOST_POWER_NORMAL_FLOOR),
      );
    }
  });
});

describe("S3 回転 非スティックロック遷移", () => {
  it("S3 回転 空中では角速度をゼロにせず解放慣性ぶんだけ減速する", async () => {
    const airConfig: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: -200 },
      stageBounds: STAGE_BOUNDS,
      terrain: [
        {
          closed: false,
          points: [
            { x: 0, y: PAD_Y },
            { x: 800, y: PAD_Y },
          ],
        },
      ],
    };
    const api = await loadRapier();
    const rig = createPogoWorld(api, airConfig);
    const state = createSimulationState();
    state.appliedAngularDegPerSec = 300;
    rig.setAngularVelocity(300);
    try {
      stepPogo(rig, airConfig, state, NONE, defaultTunables());
      expect(state.appliedAngularDegPerSec).toBeCloseTo(
        300 - ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * FIXED_STEP_SEC,
        6,
      );
    } finally {
      rig.destroy();
    }
  });

  it("S3 回転 胴体接地後の先端着地でも角速度をゼロにしない", async () => {
    const floorConfig = config();
    const api = await loadRapier();
    const rig = createPogoWorld(api, floorConfig);
    const state = createSimulationState();
    state.torsoWasTouching = true;
    state.appliedAngularDegPerSec = 300;
    rig.setAngularVelocity(300);
    try {
      stepPogo(rig, floorConfig, state, NONE, defaultTunables());
      expect(state.phase).toBe("charging");
      expect(state.appliedAngularDegPerSec).toBeCloseTo(
        300 - ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * FIXED_STEP_SEC,
        2,
      );
      expect(state.appliedAngularDegPerSec).toBeGreaterThan(0);
    } finally {
      rig.destroy();
    }
  });
});

describe("S1 スティックロック 胴体速度", () => {
  it("S1 先端が反対へ動いていても胴体が壁へ向かっていればスティックロックが発動する", async () => {
    const wallCfg: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: 200 },
      stageBounds: STAGE_BOUNDS,
      terrain: [
        {
          closed: false,
          points: [
            { x: 0, y: 500 },
            { x: 400, y: 500 },
          ],
        },
        {
          closed: false,
          points: [
            { x: 204, y: 180 },
            { x: 204, y: 220 },
          ],
        },
      ],
    };
    const api = await loadRapier();
    const rig = createPogoWorld(api, wallCfg);
    const state = createSimulationState();
    try {
      rig.world.step();
      expect(rig.contactNormals().some((n) => n.x < -0.5)).toBe(true);
      state.tipWasGrounded = true;
      state.appliedAngularDegPerSec = 300;
      rig.torsoBody.setLinvel({ x: 4, y: 0 }, true);
      rig.stickBody.setLinvel({ x: -4, y: 0 }, true);
      stepPogo(
        rig,
        wallCfg,
        state,
        { jump: false, left: false, right: true },
        defaultTunables(),
      );
      expect(state.appliedAngularDegPerSec).toBe(0);
    } finally {
      rig.destroy();
    }
  });

  it("S1 天井接触中に回転入力を続けても同ステップで再加速しない", async () => {
    const ceilingCfg: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: 200 },
      stageBounds: STAGE_BOUNDS,
      terrain: [
        {
          closed: false,
          points: [
            { x: 0, y: 500 },
            { x: 400, y: 500 },
          ],
        },
        {
          closed: false,
          points: [
            { x: 100, y: 128 },
            { x: 300, y: 128 },
          ],
        },
      ],
    };
    const api = await loadRapier();
    const rig = createPogoWorld(api, ceilingCfg);
    const state = createSimulationState();
    try {
      rig.world.step();
      expect(rig.contactNormals().some((n) => n.y > 0.5)).toBe(true);
      state.torsoWasTouching = true;
      state.appliedAngularDegPerSec = 240;
      rig.torsoBody.setLinvel({ x: 0, y: 4 }, true);
      stepPogo(
        rig,
        ceilingCfg,
        state,
        { jump: false, left: false, right: true },
        defaultTunables(),
      );
      expect(state.appliedAngularDegPerSec).toBe(0);
    } finally {
      rig.destroy();
    }
  });
});
