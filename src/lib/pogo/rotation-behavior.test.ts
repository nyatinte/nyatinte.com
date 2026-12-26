import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  AIR_ROTATION_CENTER_FROM_TIP_PX,
  BODY_TO_TIP_PX,
  BOOST_MIN_APEX_PX,
  FIXED_STEP_MS,
  PLANTED_LEAN_MAX_DEG,
  REPORT_PX_PER_M,
  ROTATION_MAX_DEG_PER_SEC,
  TIP_RADIUS,
} from "./constants";
import { stepPogo } from "./cycle";
import { loadPhysics } from "./physics-load";
import { createPogoWorld } from "./pogo-world";
import { createPogoSimulation } from "./simulate";
import { createSimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const PAD_Y = 300;
const PAD_BODY_Y = PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
const SPAWN = { x: 200, y: PAD_Y };
const DROP_SPAWN = { x: 0, y: PAD_Y - 85 * REPORT_PX_PER_M };
const NONE: PogoInputState = { jump: false, left: false, right: false };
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
const STAGE_BOUNDS = { maxX: 1760, maxY: 1980, minX: 80, minY: -4000 };
const KEYBOARD_STAGE_BOUNDS = {
  maxX: 4000,
  maxY: 1980,
  minX: -4000,
  minY: -4000,
};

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
    spawn: DROP_SPAWN,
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

type KeyboardBoostResult = {
  readonly apexPx: number;
  readonly boostedLaunch: boolean;
  readonly boostReadyAfterLaunch: boolean;
  readonly landingAlignDeg: number;
  readonly landingReady: boolean;
  readonly ouchBeforeLaunch: boolean;
  readonly readyMs: number;
  readonly landingMs: number;
};

async function runKeyboardBoost(
  direction: "left" | "right",
): Promise<KeyboardBoostResult> {
  const sim = await createPogoSimulation(keyboardConfig());
  const spinSteps = Math.round(
    (360 / ROTATION_MAX_DEG_PER_SEC) * (1000 / FIXED_STEP_MS),
  );
  try {
    let prevGrounded = false;
    let landed = false;
    let boostedLaunch = false;
    let boostReadyAfterLaunch = false;
    let readyBeforeLaunch = false;
    let readyMs = Number.NaN;
    let landingMs = Number.NaN;
    let landingAlignDeg = Number.NaN;
    let landingReady = false;
    let ouchBeforeLaunch = false;
    let minY = Number.POSITIVE_INFINITY;
    for (let step = 0; step < 800; step += 1) {
      const elapsedMs = (step + 1) * FIXED_STEP_MS;
      const rotating = !landed && step < spinSteps;
      const snapshot = sim.step(
        FIXED_STEP_MS,
        keyboardInput(direction, rotating),
      );
      if (snapshot.ouch && !boostedLaunch) {
        ouchBeforeLaunch = true;
      }
      if (snapshot.boostReady) {
        if (Number.isNaN(readyMs)) {
          readyMs = elapsedMs;
        }
        readyBeforeLaunch = true;
      }
      if (snapshot.grounded && !prevGrounded) {
        if (!landed) {
          landed = true;
          landingMs = elapsedMs;
          landingAlignDeg = signedAngleDeg(snapshot.body.angleRad);
          landingReady = snapshot.boostReady;
        } else if (boostedLaunch) {
          break;
        }
      } else if (
        !snapshot.grounded &&
        prevGrounded &&
        landed &&
        !boostedLaunch
      ) {
        boostedLaunch =
          readyBeforeLaunch && !snapshot.boostReady && !snapshot.ouch;
        boostReadyAfterLaunch = snapshot.boostReady;
        minY = snapshot.body.y;
      }
      if (boostedLaunch) {
        minY = Math.min(minY, snapshot.body.y);
      }
      prevGrounded = snapshot.grounded;
    }
    return {
      apexPx: PAD_BODY_Y - minY,
      boostedLaunch,
      boostReadyAfterLaunch,
      landingAlignDeg,
      landingMs,
      landingReady,
      ouchBeforeLaunch,
      readyMs,
    };
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadPhysics();
});

describe("R2 キーボードブースト", () => {
  it("R2 キーボードでブーストできる", async () => {
    for (const direction of ["right", "left"] as const) {
      const result = await runKeyboardBoost(direction);
      expect(result.ouchBeforeLaunch, direction).toBe(false);
      expect(result.landingReady, direction).toBe(true);
      expect(Math.abs(result.landingAlignDeg), direction).toBeLessThanOrEqual(
        PLANTED_LEAN_MAX_DEG,
      );
      expect(result.boostedLaunch, direction).toBe(true);
      expect(result.boostReadyAfterLaunch, direction).toBe(false);
      expect(result.readyMs, direction).toBeLessThan(result.landingMs);
      expect(result.apexPx, direction).toBeGreaterThan(BOOST_MIN_APEX_PX);
    }
  });
});

describe("S3 回転の中心", () => {
  it("空中回転は頭ではなく先端から約28px上の重心まわりに回る", async () => {
    const cfg: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: -2000 },
      stageBounds: STAGE_BOUNDS,
      terrain: [],
    };
    const api = await loadPhysics();
    const rig = createPogoWorld(api, cfg);
    try {
      const pivotPoint = () => {
        const torso = rig.torsoBody.translation();
        const tip = rig.stickBody.translation();
        const fraction = AIR_ROTATION_CENTER_FROM_TIP_PX / BODY_TO_TIP_PX;
        return {
          x: tip.x + (torso.x - tip.x) * fraction,
          y: tip.y + (torso.y - tip.y) * fraction,
        };
      };
      const torsoBefore = rig.torsoBody.translation();
      const pivotBefore = pivotPoint();
      rig.setAirAngle(0.5);
      const pivotAfter = pivotPoint();
      const torsoAfter = rig.torsoBody.translation();
      expect(
        Math.hypot(pivotAfter.x - pivotBefore.x, pivotAfter.y - pivotBefore.y),
      ).toBeLessThan(1e-5);
      expect(torsoAfter.y).not.toBe(torsoBefore.y);
    } finally {
      rig.destroy();
    }
  });
});

describe("S3 ゼロ慣性回転 実シミュレーション", () => {
  it("S3 回転 押下で加速し離鍵で減速・逆入力で反転する", async () => {
    const airConfig: PogoSimulationConfig = {
      goalZone: GOAL_ZONE,
      spawn: { x: 200, y: -2000 },
      stageBounds: STAGE_BOUNDS,
      terrain: [],
    };
    const api = await loadPhysics();
    const rig = createPogoWorld(api, airConfig);
    const state = createSimulationState();
    try {
      stepPogo(rig, airConfig, state, HOLD_RIGHT, defaultTunables());
      expect(state.appliedAngularDegPerSec).toBeGreaterThan(0);
      expect(state.appliedAngularDegPerSec).toBeLessThan(
        ROTATION_MAX_DEG_PER_SEC,
      );
      for (let step = 0; step < 30; step += 1) {
        stepPogo(rig, airConfig, state, HOLD_RIGHT, defaultTunables());
      }
      expect(state.appliedAngularDegPerSec).toBe(ROTATION_MAX_DEG_PER_SEC);
      for (let step = 0; step < 30; step += 1) {
        stepPogo(rig, airConfig, state, HOLD_LEFT, defaultTunables());
      }
      expect(state.appliedAngularDegPerSec).toBe(-ROTATION_MAX_DEG_PER_SEC);
      for (let step = 0; step < 30; step += 1) {
        stepPogo(rig, airConfig, state, NONE, defaultTunables());
      }
      expect(state.appliedAngularDegPerSec).toBe(0);
    } finally {
      rig.destroy();
    }
  });

  it("S3 回転 胴体接地後の先端着地でも入力なしなら角速度0にする", async () => {
    const floorConfig = config();
    const api = await loadPhysics();
    const rig = createPogoWorld(api, floorConfig);
    const state = createSimulationState();
    state.torsoWasTouching = true;
    state.appliedAngularDegPerSec = 300;
    rig.setAngularVelocity(300);
    try {
      stepPogo(rig, floorConfig, state, NONE, defaultTunables());
      expect(state.phase).toBe("charging");
      expect(state.appliedAngularDegPerSec).toBeLessThan(300);
      expect(state.appliedAngularDegPerSec).toBeGreaterThanOrEqual(0);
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
    const api = await loadPhysics();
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
    const api = await loadPhysics();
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
