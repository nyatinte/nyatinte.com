import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  FIXED_STEP_MS,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
  TIP_RADIUS,
  UNCHARGED_APEX_PX,
} from "../../lib/pogo/constants";
import { apexPxFromBp } from "../../lib/pogo/launch";
import type { Point2D } from "../../lib/pogo/coords";
import { loadRapier } from "../../lib/pogo/rapier-load";
import { createPogoSimulation } from "../../lib/pogo/simulate";
import type {
  PogoInputState,
  PogoSnapshot,
} from "../../lib/pogo/simulate-types";
import {
  GOAL_ZONE,
  SPAWN,
  START_PAD_Y,
  STAGE_BOUNDS,
  STAGE_TERRAIN,
} from "./stage-layout";

const CHARGED_APEX_PX = apexPxFromBp(90);

const STAGE_CLIMBS = [
  {
    aimDeg: 30,
    from: { x: 600, y: 2480 },
    name: "easy-1",
    padMax: 1040,
    padMin: 720,
    rise: 60,
    to: { x: 820, y: 2420 },
  },
  {
    aimDeg: 32,
    from: { x: 900, y: 2420 },
    name: "easy-2",
    padMax: 1320,
    padMin: 1040,
    rise: 60,
    to: { x: 1140, y: 2360 },
  },
  {
    aimDeg: 14,
    from: { x: 1280, y: 2360 },
    name: "easy-slope",
    padMax: 1840,
    padMin: 1680,
    rise: 70,
    to: { x: 1740, y: 2290 },
  },
  {
    aimDeg: 23,
    from: { x: 1740, y: 2290 },
    name: "easy-3",
    padMax: 1960,
    padMin: 1840,
    rise: 60,
    to: { x: 1880, y: 2230 },
  },
  {
    aimDeg: 32,
    from: { x: 1860, y: 2230 },
    name: "mid-1",
    padMax: 2160,
    padMin: 1960,
    rise: 95,
    to: { x: 2040, y: 2135 },
  },
  {
    aimDeg: 29,
    from: { x: 2060, y: 2135 },
    name: "mid-2",
    padMax: 2340,
    padMin: 2160,
    rise: 100,
    to: { x: 2240, y: 2035 },
  },
  {
    aimDeg: 36,
    from: { x: 2300, y: 2035 },
    name: "mid-slope",
    padMax: 2600,
    padMin: 2440,
    rise: 50,
    to: { x: 2500, y: 1985 },
  },
  {
    aimDeg: 29,
    from: { x: 2500, y: 1985 },
    name: "mid-3",
    padMax: 2760,
    padMin: 2600,
    rise: 105,
    to: { x: 2660, y: 1880 },
  },
  {
    aimDeg: 29,
    from: { x: 2660, y: 1880 },
    name: "narrow-1",
    padMax: 2900,
    padMin: 2760,
    rise: 110,
    to: { x: 2820, y: 1770 },
  },
  {
    aimDeg: 28,
    from: { x: 2820, y: 1770 },
    name: "narrow-2",
    padMax: 3040,
    padMin: 2900,
    rise: 110,
    to: { x: 2960, y: 1660 },
  },
  {
    aimDeg: 28,
    from: { x: 2960, y: 1660 },
    name: "narrow-3",
    padMax: 3200,
    padMin: 3040,
    rise: 110,
    to: { x: 3100, y: 1550 },
  },
  {
    aimDeg: 29,
    from: { x: 3100, y: 1550 },
    name: "wall-1",
    padMax: 3340,
    padMin: 3200,
    rise: 110,
    to: { x: 3260, y: 1440 },
  },
  {
    aimDeg: 27,
    from: { x: 3260, y: 1440 },
    name: "wall-2",
    padMax: 3480,
    padMin: 3340,
    rise: 110,
    to: { x: 3400, y: 1330 },
  },
  {
    aimDeg: 27,
    from: { x: 3400, y: 1330 },
    name: "wall-3",
    padMax: 3720,
    padMin: 3480,
    rise: 110,
    to: { x: 3560, y: 1220 },
  },
  {
    aimDeg: 20,
    from: { x: 3580, y: 1220 },
    name: "over-1",
    padMax: 4040,
    padMin: 3640,
    rise: 125,
    to: { x: 3800, y: 1095 },
  },
  {
    aimDeg: 20,
    from: { x: 3890, y: 1095 },
    name: "over-2",
    padMax: 4300,
    padMin: 3960,
    rise: 125,
    to: { x: 4100, y: 970 },
  },
  {
    aimDeg: 14,
    from: { x: 4260, y: 970 },
    name: "final-slope",
    padMax: 4980,
    padMin: 4660,
    rise: 70,
    to: { x: 4800, y: 900 },
  },
  {
    aimDeg: 29,
    from: { x: 4880, y: 900 },
    name: "final-1",
    padMax: 5140,
    padMin: 4980,
    rise: 110,
    to: { x: 5060, y: 790 },
  },
  {
    aimDeg: 14,
    from: { x: 5100, y: 790 },
    name: "final-2",
    padMax: 5480,
    padMin: 5140,
    rise: 110,
    to: { x: 5300, y: 680 },
  },
] as const;

type Climb = (typeof STAGE_CLIMBS)[number];

const IDLE: PogoInputState = { jump: false, left: false, right: false };
const MAX_CLIMB_STEPS = 1440;

function config(spawn: Point2D) {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: [STAGE_TERRAIN],
  };
}

function createClimbInput(aimDeg: number) {
  const targetRad = (aimDeg * Math.PI) / 180;
  const releaseDecelRadPerSec2 =
    (ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * Math.PI) / 180;
  let prevAngleRad = 0;
  let wasGrounded = true;
  return (snapshot: PogoSnapshot): PogoInputState => {
    if (!snapshot.grounded) {
      wasGrounded = false;
      return { jump: true, left: false, right: false };
    }
    if (!wasGrounded) {
      prevAngleRad = snapshot.body.angleRad;
      wasGrounded = true;
    }
    const angleRad = snapshot.body.angleRad;
    const angularRadPerSec = (angleRad - prevAngleRad) / (FIXED_STEP_MS / 1000);
    prevAngleRad = angleRad;
    const leadSec = (2 * Math.abs(angularRadPerSec)) / releaseDecelRadPerSec2;
    const projectedRad = angleRad + angularRadPerSec * leadSec;
    return {
      jump: true,
      left: projectedRad > targetRad,
      right: projectedRad < targetRad,
    };
  };
}

function landed(snapshot: PogoSnapshot, climb: Climb): boolean {
  return (
    snapshot.grounded &&
    snapshot.tip.y <= climb.to.y + 2 &&
    snapshot.tip.x >= climb.padMin &&
    snapshot.tip.x <= climb.padMax
  );
}

async function reachUpperPad(climb: Climb): Promise<PogoSnapshot | null> {
  const sim = await createPogoSimulation(config(climb.from));
  try {
    let snapshot: PogoSnapshot = {
      body: { angleRad: 0, x: climb.from.x, y: climb.from.y },
      boostLaunchCount: 0,
      boostReady: false,
      fixedStepHz: 120,
      grounded: true,
      ouch: false,
      physicsStepCount: 0,
      reachedGoal: false,
      resetCount: 0,
      respawns: 0,
      tip: { angleRad: 0, x: climb.from.x, y: climb.from.y },
    };
    const input = createClimbInput(climb.aimDeg);
    for (let step = 0; step < MAX_CLIMB_STEPS; step += 1) {
      snapshot = sim.step(FIXED_STEP_MS, input(snapshot));
      if (landed(snapshot, climb)) {
        if (climb.name !== "final-2" || snapshot.reachedGoal) {
          return snapshot;
        }
        for (let extra = 0; extra < 240; extra += 1) {
          snapshot = sim.step(FIXED_STEP_MS, input(snapshot));
          if (snapshot.reachedGoal) {
            return snapshot;
          }
        }
        return snapshot;
      }
    }
    return null;
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadRapier();
});

describe("R3 非線形ブースト数式 stage climbs", () => {
  it("R3 非線形ブースト数式 keeps every rise within the charged hop and easy rises within the uncharged hop", () => {
    for (const climb of STAGE_CLIMBS) {
      const rise = climb.from.y - climb.to.y;
      expect(rise).toBe(climb.rise);
      expect(rise).toBeGreaterThan(0);
      expect(rise).toBeLessThanOrEqual(CHARGED_APEX_PX - 16);
      if (climb.name.startsWith("easy-")) {
        expect(rise).toBeLessThanOrEqual(UNCHARGED_APEX_PX);
      }
    }
  });

  for (const climb of STAGE_CLIMBS) {
    it(`R3 非線形ブースト数式 reaches the upper pad of ${climb.name}`, async () => {
      const snapshot = await reachUpperPad(climb);
      expect(
        snapshot,
        `${climb.name}: did not land on pad ${climb.padMin}-${climb.padMax} at y≤${climb.to.y}`,
      ).not.toBeNull();
      if (climb.name === "final-2" && snapshot) {
        expect(snapshot.reachedGoal).toBe(true);
      }
    });
  }

  it("settles on the production start pad after spawn", async () => {
    const sim = await createPogoSimulation(config(SPAWN));
    const expectedBodyY = START_PAD_Y - TIP_RADIUS - BODY_TO_TIP_PX;
    try {
      let settledBodyY: number | null = null;
      for (let step = 0; step < MAX_CLIMB_STEPS; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, IDLE);
        if (
          snapshot.grounded &&
          Math.abs(snapshot.body.y - expectedBodyY) <= 3
        ) {
          settledBodyY = snapshot.body.y;
          break;
        }
      }
      expect(settledBodyY).not.toBeNull();
    } finally {
      sim.destroy();
    }
  });
});
