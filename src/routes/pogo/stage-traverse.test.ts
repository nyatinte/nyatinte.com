import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BODY_TO_TIP_PX,
  CHARGED_APEX_PX,
  FIXED_STEP_MS,
  TIP_RADIUS,
  UNCHARGED_APEX_PX,
} from "../../lib/pogo/constants";
import type { Point2D } from "../../lib/pogo/coords";
import { loadRapier } from "../../lib/pogo/rapier-load";
import { createPogoSimulation } from "../../lib/pogo/simulate";
import type {
  PogoInputState,
  PogoSnapshot,
} from "../../lib/pogo/simulate-types";
import {
  CHECKPOINT_Y,
  GOAL_SURFACE_Y,
  GOAL_ZONE,
  SPAWN,
  STAGE_BOUNDS,
  STAGE_TERRAINS,
  START_PAD_Y,
} from "./stage-layout";

const STAGE_CLIMBS = [
  {
    aimDeg: 28,
    from: { x: 500, y: START_PAD_Y },
    name: "easy-1",
    padMax: 980,
    padMin: 720,
    rise: 75,
    to: { x: 820, y: 2405 },
  },
  {
    aimDeg: 28,
    from: { x: 920, y: 2405 },
    name: "easy-2",
    padMax: 1520,
    padMin: 1120,
    rise: 75,
    to: { x: 1240, y: 2330 },
  },
  {
    aimDeg: 28,
    from: { x: 1880, y: 1780 },
    name: "island-1",
    padMax: 2170,
    padMin: 1990,
    rise: 105,
    to: { x: 2080, y: 1675 },
  },
  {
    aimDeg: 28,
    from: { x: 2130, y: 1675 },
    name: "island-2",
    padMax: 2430,
    padMin: 2250,
    rise: 110,
    to: { x: 2340, y: 1565 },
  },
  {
    aimDeg: -28,
    from: { x: 2290, y: 1565 },
    name: "island-3-left",
    padMax: 2170,
    padMin: 1990,
    rise: 110,
    to: { x: 2080, y: 1455 },
  },
  {
    aimDeg: 28,
    from: { x: 2130, y: 1455 },
    name: "island-4-right",
    padMax: 2440,
    padMin: 2250,
    rise: 110,
    to: { x: 2345, y: 1345 },
  },
  {
    aimDeg: 32,
    from: { x: 2410, y: 1345 },
    name: "mid-mesa",
    padMax: 3010,
    padMin: 2550,
    rise: 105,
    to: { x: 2630, y: 1240 },
  },
  {
    aimDeg: 34,
    from: { x: 2885, y: 915 },
    name: "tower-summit",
    padMax: 3310,
    padMin: 3050,
    rise: 115,
    to: { x: 3140, y: 800 },
  },
  {
    aimDeg: 28,
    from: { x: 3280, y: 800 },
    name: "sky-1",
    padMax: 3570,
    padMin: 3400,
    rise: 110,
    to: { x: 3485, y: 690 },
  },
  {
    aimDeg: 28,
    from: { x: 3540, y: 690 },
    name: "sky-2",
    padMax: 3830,
    padMin: 3660,
    rise: 115,
    to: { x: 3745, y: 575 },
  },
  {
    aimDeg: 32,
    from: { x: 3800, y: 575 },
    name: "checkpoint",
    padMax: 4290,
    padMin: 3950,
    rise: 115,
    to: { x: 4040, y: CHECKPOINT_Y },
  },
  {
    aimDeg: 28,
    from: { x: 4650, y: 760 },
    name: "pillar-1",
    padMax: 4980,
    padMin: 4790,
    rise: 30,
    to: { x: 4885, y: 730 },
  },
  {
    aimDeg: 28,
    from: { x: 4920, y: 730 },
    name: "pillar-2",
    padMax: 5240,
    padMin: 5050,
    rise: 40,
    to: { x: 5145, y: 690 },
  },
  {
    aimDeg: 28,
    from: { x: 5180, y: 690 },
    name: "pillar-3",
    padMax: 5500,
    padMin: 5310,
    rise: 40,
    to: { x: 5405, y: 650 },
  },
  {
    aimDeg: 28,
    from: { x: 5440, y: 650 },
    name: "pillar-4",
    padMax: 5760,
    padMin: 5570,
    rise: 40,
    to: { x: 5665, y: 610 },
  },
  {
    aimDeg: 28,
    from: { x: 5700, y: 610 },
    name: "pillar-exit",
    padMax: 6000,
    padMin: 5830,
    rise: 40,
    to: { x: 5915, y: 570 },
  },
  {
    aimDeg: 28,
    from: { x: 6820, y: 480 },
    name: "sky-3",
    padMax: 7150,
    padMin: 6960,
    rise: 110,
    to: { x: 7055, y: 370 },
  },
  {
    aimDeg: 28,
    from: { x: 7090, y: 370 },
    name: "sky-4",
    padMax: 7410,
    padMin: 7220,
    rise: 110,
    to: { x: 7315, y: 260 },
  },
  {
    aimDeg: 30,
    from: { x: 7350, y: 260 },
    name: "final-goal",
    padMax: 7710,
    padMin: 7490,
    rise: 100,
    to: { x: 7600, y: GOAL_SURFACE_Y },
  },
] as const;

type Climb = (typeof STAGE_CLIMBS)[number];

const IDLE: PogoInputState = { jump: false, left: false, right: false };
const MAX_CLIMB_STEPS = 1440;
const MAX_WALL_CLIMB_STEPS = 3600;

function config(spawn: Point2D) {
  return {
    goalZone: GOAL_ZONE,
    spawn,
    stageBounds: STAGE_BOUNDS,
    terrain: STAGE_TERRAINS,
  };
}

function initialSnapshot(spawn: Point2D): PogoSnapshot {
  return {
    body: { angleRad: 0, x: spawn.x, y: spawn.y },
    boostLaunchCount: 0,
    boostReady: false,
    boostSpark: null,
    fixedStepHz: 120,
    grounded: true,
    ouch: false,
    physicsStepCount: 0,
    reachedGoal: false,
    resetCount: 0,
    respawns: 0,
    tip: { angleRad: 0, x: spawn.x, y: spawn.y },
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
  return {
    jump: true,
    left: diff < 0,
    right: diff > 0,
  };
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
    snapshot.tip.y <= climb.to.y + 4 &&
    snapshot.tip.x >= climb.padMin &&
    snapshot.tip.x <= climb.padMax
  );
}

async function reachUpperPad(climb: Climb): Promise<PogoSnapshot | null> {
  const sim = await createPogoSimulation(config(climb.from));
  try {
    let snapshot = initialSnapshot(climb.from);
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
  await loadRapier();
});

describe("stage climbs", () => {
  it("keeps direct climbs within charged hop and easy climbs within uncharged hop", () => {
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

  it("crosses the low-ceiling tunnel with tap hops, then climbs out charged", async () => {
    const start = { x: 5920, y: 570 };
    const sim = await createPogoSimulation(config(start));
    try {
      let snapshot = initialSnapshot(start);
      let underCeiling = false;
      let exited = false;
      for (let step = 0; step < MAX_CLIMB_STEPS * 2 && !exited; step += 1) {
        const charge = snapshot.tip.x > 6470;
        underCeiling ||= snapshot.tip.x > 6100 && snapshot.tip.x < 6400;
        const input = snapshot.grounded
          ? steerToward(snapshot.body.angleRad, charge ? 28 : 16)
          : { jump: charge, left: false, right: false };
        snapshot = sim.step(FIXED_STEP_MS, { ...input, jump: charge });
        exited =
          snapshot.grounded &&
          snapshot.tip.y <= 484 &&
          snapshot.tip.x >= 6640 &&
          snapshot.tip.x <= 6950;
      }
      expect(underCeiling).toBe(true);
      expect(exited).toBe(true);
    } finally {
      sim.destroy();
    }
  });

  it("climbs out of the pillar pit back onto the ledge", async () => {
    const start = { x: 4810, y: 980 };
    const sim = await createPogoSimulation(config(start));
    try {
      let snapshot = initialSnapshot(start);
      const input = createClimbInput(-28);
      let backOnLedge = false;
      for (let step = 0; step < MAX_CLIMB_STEPS && !backOnLedge; step += 1) {
        snapshot = sim.step(FIXED_STEP_MS, input(snapshot));
        backOnLedge =
          snapshot.grounded && snapshot.tip.y <= 764 && snapshot.tip.x <= 4720;
      }
      expect(backOnLedge).toBe(true);
    } finally {
      sim.destroy();
    }
  });

  it("climbs the vertical wall-jump chimney using both walls", async () => {
    const start = { x: 1465, y: 2330 };
    const sim = await createPogoSimulation(config(start));
    let hitRightWall = false;
    let hitLeftWall = false;
    let targetWall: "left" | "right" = "right";
    let wasGrounded = true;
    try {
      let snapshot = initialSnapshot(start);
      let reachedPlateau = false;
      for (let step = 0; step < MAX_WALL_CLIMB_STEPS; step += 1) {
        if (snapshot.grounded && !wasGrounded) {
          if (
            snapshot.tip.x >= 1535 &&
            snapshot.tip.y < 2300 &&
            snapshot.tip.y > 1800
          ) {
            hitRightWall = true;
            targetWall = "left";
          } else if (
            snapshot.tip.x <= 1395 &&
            snapshot.tip.y < 2190 &&
            snapshot.tip.y > 1690
          ) {
            hitLeftWall = true;
            targetWall = "right";
          }
        }
        wasGrounded = snapshot.grounded;

        if (
          snapshot.grounded &&
          snapshot.tip.y <= 1784 &&
          snapshot.tip.x >= 1560 &&
          snapshot.tip.x <= 1920
        ) {
          reachedPlateau = true;
          break;
        }

        let input: PogoInputState;
        if (snapshot.grounded) {
          const groundAim =
            snapshot.tip.x >= 1535 && snapshot.tip.y < 2300
              ? -35
              : snapshot.tip.x <= 1395 && snapshot.tip.y < 2190
                ? 35
                : 28;
          input = steerToward(snapshot.body.angleRad, groundAim, 2);
        } else {
          const airAim = targetWall === "right" ? -42 : 42;
          input = steerToward(snapshot.body.angleRad, airAim, 3);
        }
        snapshot = sim.step(FIXED_STEP_MS, input);
      }
      expect(hitRightWall).toBe(true);
      expect(hitLeftWall).toBe(true);
      expect(reachedPlateau).toBe(true);
    } finally {
      sim.destroy();
    }
  });

  for (const kick of [
    {
      approachDeg: 24,
      from: { x: 2920, y: 1240 },
      kickDeg: -34,
      name: "wall-kick-1",
      padMax: 2915,
      padMin: 2740,
      toY: 1080,
    },
    {
      approachDeg: 30,
      from: { x: 2895, y: 1080 },
      kickDeg: -38,
      name: "wall-kick-2",
      padMax: 2915,
      padMin: 2740,
      toY: 915,
    },
  ] as const) {
    it(`climbs ${kick.name} by kicking off the vertical tower wall`, async () => {
      expect(kick.from.y - kick.toY).toBeGreaterThan(CHARGED_APEX_PX);
      const sim = await createPogoSimulation(config(kick.from));
      let kickedWall = false;
      let landedOnTarget = false;
      let wasGrounded = true;
      try {
        let snapshot = initialSnapshot(kick.from);
        for (let step = 0; step < MAX_CLIMB_STEPS; step += 1) {
          if (
            snapshot.grounded &&
            !wasGrounded &&
            snapshot.tip.x >= 3025 &&
            snapshot.tip.y < kick.from.y - 50
          ) {
            kickedWall = true;
          }
          wasGrounded = snapshot.grounded;

          if (
            kickedWall &&
            snapshot.grounded &&
            snapshot.tip.y <= kick.toY + 4 &&
            snapshot.tip.x >= kick.padMin &&
            snapshot.tip.x <= kick.padMax
          ) {
            landedOnTarget = true;
            break;
          }

          let input: PogoInputState;
          if (!kickedWall) {
            input = snapshot.grounded
              ? steerToward(snapshot.body.angleRad, kick.approachDeg, 2)
              : steerToward(snapshot.body.angleRad, -42, 3);
          } else if (snapshot.grounded) {
            input = steerToward(snapshot.body.angleRad, kick.kickDeg, 2);
          } else {
            input = steerToward(snapshot.body.angleRad, 0, 3);
          }
          snapshot = sim.step(FIXED_STEP_MS, input);
        }
        expect(kickedWall).toBe(true);
        expect(landedOnTarget).toBe(true);
      } finally {
        sim.destroy();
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
