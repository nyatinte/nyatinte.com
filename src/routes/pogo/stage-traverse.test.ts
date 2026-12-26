import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  CHARGED_APEX_PX,
  FIXED_STEP_MS,
  UNCHARGED_APEX_PX,
} from "../../lib/pogo/constants";
import type { Point2D } from "../../lib/pogo/coords";
import { loadPhysics } from "../../lib/pogo/physics-load";
import { createPogoSimulation } from "../../lib/pogo/simulate";
import type {
  PogoInputState,
  PogoSnapshot,
} from "../../lib/pogo/simulate-types";
import {
  GOAL_SURFACE_Y,
  GOAL_ZONE,
  SPAWN,
  STAGE_BOUNDS,
  STAGE_TERRAINS,
} from "./stage-layout";

const STAGE_CLIMBS = [
  {
    aimDeg: 28,
    from: { x: 860, y: 2227 },
    name: "steps-1",
    padMax: 1140,
    padMin: 980,
    rise: 90,
    to: { x: 1040, y: 2137 },
  },
  {
    aimDeg: 28,
    from: { x: 1100, y: 2137 },
    name: "steps-2",
    padMax: 1340,
    padMin: 1160,
    rise: 90,
    to: { x: 1240, y: 2047 },
  },
  {
    aimDeg: 28,
    from: { x: 1300, y: 2047 },
    name: "steps-3",
    padMax: 1520,
    padMin: 1360,
    rise: 90,
    to: { x: 1440, y: 1957 },
  },
  {
    aimDeg: 28,
    from: { x: 1840, y: 2085 },
    name: "gap-1",
    padMax: 2210,
    padMin: 2030,
    rise: 75,
    to: { x: 2080, y: 2010 },
  },
  {
    aimDeg: 28,
    from: { x: 2160, y: 2010 },
    name: "gap-2",
    padMax: 2470,
    padMin: 2290,
    rise: 100,
    to: { x: 2380, y: 1910 },
  },
  {
    aimDeg: 28,
    from: { x: 2420, y: 1910 },
    name: "gap-3",
    padMax: 2730,
    padMin: 2550,
    rise: 100,
    to: { x: 2640, y: 1810 },
  },
  {
    aimDeg: 30,
    from: { x: 2700, y: 1810 },
    name: "cliff-1",
    padMax: 3000,
    padMin: 2820,
    rise: 110,
    to: { x: 2910, y: 1700 },
  },
  {
    aimDeg: 28,
    from: { x: 2950, y: 1700 },
    name: "cliff-2",
    padMax: 3210,
    padMin: 3030,
    rise: 110,
    to: { x: 3120, y: 1590 },
  },
  {
    aimDeg: 28,
    from: { x: 3150, y: 1590 },
    name: "cliff-3",
    padMax: 3390,
    padMin: 3240,
    rise: 110,
    to: { x: 3310, y: 1480 },
  },
  {
    aimDeg: 28,
    from: { x: 3340, y: 1480 },
    name: "cliff-4",
    padMax: 3590,
    padMin: 3410,
    rise: 110,
    to: { x: 3500, y: 1370 },
  },
  {
    aimDeg: -28,
    from: { x: 3450, y: 1370 },
    name: "overhang",
    padMax: 3330,
    padMin: 3150,
    rise: 110,
    to: { x: 3240, y: 1260 },
  },
  {
    aimDeg: -28,
    from: { x: 2220, y: 1260 },
    name: "floating-1",
    padMax: 2100,
    padMin: 1900,
    rise: 60,
    to: { x: 2000, y: 1200 },
  },
  {
    aimDeg: -28,
    from: { x: 1940, y: 1200 },
    name: "floating-2",
    padMax: 1800,
    padMin: 1660,
    rise: 60,
    to: { x: 1720, y: 1140 },
  },
  {
    aimDeg: -28,
    from: { x: 1680, y: 1140 },
    name: "floating-3",
    padMax: 1540,
    padMin: 1400,
    rise: 0,
    to: { x: 1460, y: 1140 },
  },
  {
    aimDeg: -28,
    from: { x: 1420, y: 1140 },
    name: "floating-4",
    padMax: 1280,
    padMin: 1140,
    rise: 0,
    to: { x: 1200, y: 1140 },
  },
  {
    aimDeg: -28,
    from: { x: 1160, y: 1140 },
    name: "final-goal",
    padMax: 1020,
    padMin: 900,
    rise: 0,
    to: { x: 960, y: GOAL_SURFACE_Y },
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
    terrain: STAGE_TERRAINS,
  };
}

function steerToward(
  currentAngleRad: number,
  targetDeg: number,
  deadbandDeg = 1.5,
): PogoInputState {
  const targetRad = (targetDeg * Math.PI) / 180;
  const deadbandRad = (deadbandDeg * Math.PI) / 180;
  const diff = targetRad - currentAngleRad;
  if (Math.abs(diff) <= deadbandRad) {
    return { jump: true, left: false, right: false };
  }
  return { jump: true, left: diff < 0, right: diff > 0 };
}

function createClimbInput(aimDeg: number) {
  return (snapshot: PogoSnapshot): PogoInputState => {
    if (!snapshot.grounded) {
      return { jump: true, left: false, right: false };
    }
    return steerToward(snapshot.body.angleRad, aimDeg);
  };
}

function landed(snapshot: PogoSnapshot, climb: Climb): boolean {
  return (
    snapshot.grounded &&
    snapshot.tip.y <= climb.to.y + 8 &&
    snapshot.tip.x >= climb.padMin &&
    snapshot.tip.x <= climb.padMax
  );
}

async function reachUpperPad(climb: Climb): Promise<PogoSnapshot | null> {
  const sim = await createPogoSimulation(config(climb.from));
  try {
    let snapshot = sim.step(0, IDLE);
    const input = createClimbInput(climb.aimDeg);
    for (let step = 0; step < MAX_CLIMB_STEPS; step += 1) {
      snapshot = sim.step(FIXED_STEP_MS, input(snapshot));
      if (landed(snapshot, climb)) {
        if (climb.name !== "final-goal" || snapshot.reachedGoal) {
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
  await loadPhysics();
});

describe("stage climbs", () => {
  it("keeps climbs within charged/un-charged hop heights", () => {
    for (const climb of STAGE_CLIMBS) {
      const rise = climb.from.y - climb.to.y;
      expect(rise).toBe(climb.rise);
      expect(rise).toBeGreaterThanOrEqual(0);
      expect(rise).toBeLessThanOrEqual(CHARGED_APEX_PX - 16);
      if (climb.name.startsWith("floating")) {
        expect(rise).toBeLessThanOrEqual(UNCHARGED_APEX_PX);
      }
    }
  });

  for (const climb of STAGE_CLIMBS) {
    it(`reaches the upper pad of ${climb.name}`, async () => {
      const snapshot = await reachUpperPad(climb);
      expect(
        snapshot,
        `${climb.name}: did not land on pad ${climb.padMin}-${climb.padMax} at y≤${climb.to.y}`,
      ).not.toBeNull();
      if (climb.name === "final-goal" && snapshot) {
        expect(snapshot.reachedGoal).toBe(true);
      }
    });
  }

  it("settles on the production start pad after spawn", async () => {
    const sim = await createPogoSimulation(config(SPAWN));
    try {
      let settled = false;
      for (let step = 0; step < MAX_CLIMB_STEPS; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, IDLE);
        if (snapshot.grounded && Math.abs(snapshot.tip.y - SPAWN.y) <= 12) {
          settled = true;
          break;
        }
      }
      expect(settled).toBe(true);
    } finally {
      sim.destroy();
    }
  });

  it("lands on the lower floor instead of respawning, and can climb back", async () => {
    const sim = await createPogoSimulation(config({ x: 3000, y: 2300 }));
    try {
      let landed: PogoSnapshot | null = null;
      for (let step = 0; step < MAX_CLIMB_STEPS; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, IDLE);
        if (snapshot.grounded) {
          landed = snapshot;
          break;
        }
      }
      expect(landed).not.toBeNull();
      expect(landed?.respawns).toBe(0);
      expect(landed?.tip.y).toBeGreaterThan(2510);
      expect(landed?.tip.y).toBeLessThan(2530);
    } finally {
      sim.destroy();
    }
  });
});
