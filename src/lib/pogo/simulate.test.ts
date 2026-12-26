import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BOOST_MIN_APEX_PX,
  CHARGED_APEX_PX,
  FIXED_STEP_HZ,
  FIXED_STEP_MS,
  UNCHARGED_APEX_PX,
} from "./constants";
import type { Point2D } from "./coords";
import { loadPhysics } from "./physics-load";
import { createPogoSimulation } from "./simulate";
import type {
  PogoInputState,
  PogoSimulation,
  PogoSimulationConfig,
} from "./simulate-types";

const PAD_Y = 300;
const SPAWN = { x: 200, y: PAD_Y };
const INPUT_NONE: PogoInputState = { jump: false, left: false, right: false };
const INPUT_HOLD: PogoInputState = { jump: true, left: false, right: false };
const INPUT_HOLD_RIGHT: PogoInputState = {
  jump: true,
  left: false,
  right: true,
};
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 980, minX: 80, minY: 80 };

function flatPad(): Array<Point2D> {
  return [
    { x: 0, y: PAD_Y },
    { x: 400, y: PAD_Y },
  ];
}

function config(points: Array<Point2D> = flatPad()): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn: SPAWN,
    stageBounds: STAGE_BOUNDS,
    terrain: [{ closed: false, points }],
  };
}

type Flight = {
  readonly apexPx: number;
  readonly groundedSteps: number;
  readonly takeoffAngleRad: number;
  readonly takeoffTipX: number;
  readonly tipDriftPx: number;
};

function firstFlight(
  sim: PogoSimulation,
  input: PogoInputState | ((step: number) => PogoInputState),
): Flight {
  let grounded = true;
  let groundBodyY: number | null = null;
  let takeoffTipX = 0;
  let takeoffAngleRad = 0;
  let groundedTipX = 0;
  let tipDriftPx = 0;
  let groundedSteps = 0;
  let apexBodyY = Number.POSITIVE_INFINITY;

  for (let step = 0; step < 2400; step += 1) {
    const snapshot = sim.step(
      FIXED_STEP_MS,
      typeof input === "function" ? input(step) : input,
    );
    if (grounded) {
      if (!snapshot.grounded) {
        grounded = false;
        continue;
      }
      groundBodyY ??= snapshot.body.y;
      takeoffTipX = snapshot.tip.x;
      takeoffAngleRad = snapshot.body.angleRad;
      if (groundedSteps === 0) {
        groundedTipX = snapshot.tip.x;
      }
      tipDriftPx = Math.max(
        tipDriftPx,
        Math.abs(snapshot.tip.x - groundedTipX),
      );
      groundedSteps += 1;
      continue;
    }
    apexBodyY = Math.min(apexBodyY, snapshot.body.y);
    if (snapshot.grounded) {
      break;
    }
  }

  return {
    apexPx: (groundBodyY ?? 0) - apexBodyY,
    groundedSteps,
    takeoffAngleRad,
    takeoffTipX,
    tipDriftPx,
  };
}

async function withSim(
  input: (sim: PogoSimulation) => void | Promise<void>,
  terrain: Array<Point2D> = flatPad(),
): Promise<void> {
  const sim = await createPogoSimulation(config(terrain));
  try {
    await input(sim);
  } finally {
    sim.destroy();
  }
}

async function releaseHopApexPx(holdTicks: number): Promise<number> {
  const sim = await createPogoSimulation(config());
  try {
    let landed = false;
    let releaseRemaining = 0;
    let groundY = 0;
    let minY = Number.POSITIVE_INFINITY;
    let airborne = false;
    for (let step = 0; step < 2400; step += 1) {
      let input = INPUT_NONE;
      if (landed && releaseRemaining > 0) {
        input = INPUT_HOLD;
        releaseRemaining -= 1;
      }
      const snapshot = sim.step(FIXED_STEP_MS, input);
      if (!landed) {
        if (snapshot.grounded) {
          landed = true;
          groundY = snapshot.body.y;
          releaseRemaining = holdTicks;
        }
        continue;
      }
      if (!airborne) {
        if (!snapshot.grounded) {
          airborne = true;
          minY = snapshot.body.y;
        }
        continue;
      }
      minY = Math.min(minY, snapshot.body.y);
      if (snapshot.grounded) {
        return groundY - minY;
      }
    }
    return Number.NaN;
  } finally {
    sim.destroy();
  }
}

beforeAll(async () => {
  await loadPhysics();
});

describe("Physics pogo cycle", () => {
  it("R3 非線形ブースト数式 auto-bounces to the uncharged height goal", async () => {
    await withSim((sim) => {
      const flight = firstFlight(sim, INPUT_NONE);
      expect(flight.apexPx).toBeCloseTo(UNCHARGED_APEX_PX, -1);
      expect(flight.apexPx).toBeGreaterThan(UNCHARGED_APEX_PX * 0.85);
      expect(flight.apexPx).toBeLessThan(UNCHARGED_APEX_PX * 1.15);
    });
  });

  it("R3 非線形ブースト数式 hops higher when Space is held through the contact", async () => {
    await withSim((sim) => {
      const flight = firstFlight(sim, INPUT_HOLD);
      expect(flight.apexPx).toBeGreaterThan(UNCHARGED_APEX_PX * 1.3);
      expect(flight.apexPx).toBeCloseTo(CHARGED_APEX_PX, -1);
      expect(flight.apexPx).toBeLessThan(BOOST_MIN_APEX_PX);
    });
  });

  it("R3 非線形ブースト数式 gives a shorter hop when Space is released early", async () => {
    await withSim((sim) => {
      const early = firstFlight(sim, (step) => ({
        ...INPUT_HOLD,
        jump: step < 3,
      }));
      expect(early.apexPx).toBeLessThan(CHARGED_APEX_PX * 0.9);
      expect(early.apexPx).toBeGreaterThan(UNCHARGED_APEX_PX * 0.5);
    });
  });

  it("R5 接地圧縮フェーズ keeps the grounded tip pinned while rotating", async () => {
    await withSim((sim) => {
      const flight = firstFlight(sim, INPUT_HOLD_RIGHT);
      expect(flight.groundedSteps).toBeGreaterThan(4);
      expect(flight.tipDriftPx).toBeLessThan(3);
      expect(flight.takeoffAngleRad).toBeGreaterThan(0.1);
    });
  });

  it("R5 接地圧縮フェーズ releases the tip pivot after takeoff", async () => {
    const sim = await createPogoSimulation(config());
    try {
      const flight = firstFlight(sim, INPUT_HOLD_RIGHT);
      let tipX = flight.takeoffTipX;
      for (let step = 0; step < 60; step += 1) {
        tipX = sim.step(FIXED_STEP_MS, INPUT_HOLD_RIGHT).tip.x;
      }
      expect(Math.abs(tipX - flight.takeoffTipX)).toBeGreaterThan(10);
    } finally {
      sim.destroy();
    }
  });

  it("keeps auto-bouncing after a manual respawn without counting a fall", async () => {
    await withSim((sim) => {
      firstFlight(sim, INPUT_NONE);
      sim.respawn("manual");
      const afterReset = firstFlight(sim, INPUT_NONE);
      const snapshot = sim.step(FIXED_STEP_MS, INPUT_NONE);
      expect(snapshot.respawns).toBe(0);
      expect(afterReset.apexPx).toBeGreaterThan(UNCHARGED_APEX_PX * 0.85);
    });
  });

  it("counts a kill-plane fall but not a manual reset", async () => {
    await withSim((sim) => {
      sim.respawn("manual");
      const manual = sim.step(FIXED_STEP_MS, INPUT_NONE);
      expect(manual.respawns).toBe(0);
      sim.respawn("fall");
      const fall = sim.step(FIXED_STEP_MS, INPUT_NONE);
      expect(fall.respawns).toBe(1);
    });
  });

  it("R5 接地圧縮フェーズ registers a Space press slightly before landing as a charged hop", async () => {
    await withSim((sim) => {
      firstFlight(sim, INPUT_NONE);
      let holdLeft = 0;
      let released = false;
      let sawGroundAfterRelease = false;
      let groundY: number | null = null;
      let peakY = Number.POSITIVE_INFINITY;
      let apexPx = 0;
      for (let step = 0; step < 2400; step += 1) {
        const jump = holdLeft > 0;
        if (holdLeft > 0) {
          holdLeft -= 1;
          if (holdLeft === 0) {
            released = true;
          }
        }
        const snapshot = sim.step(FIXED_STEP_MS, {
          jump,
          left: false,
          right: false,
        });
        if (!released && !snapshot.grounded && snapshot.body.y > PAD_Y - 150) {
          holdLeft = 6;
          continue;
        }
        if (!released) {
          continue;
        }
        if (!sawGroundAfterRelease) {
          if (snapshot.grounded) {
            sawGroundAfterRelease = true;
            groundY = snapshot.body.y;
          }
          continue;
        }
        if (!snapshot.grounded) {
          peakY = Math.min(peakY, snapshot.body.y);
          continue;
        }
        if (peakY < Number.POSITIVE_INFINITY) {
          apexPx = (groundY ?? snapshot.body.y) - peakY;
          break;
        }
      }
      expect(released).toBe(true);
      expect(sawGroundAfterRelease).toBe(true);
      expect(apexPx).toBeGreaterThan(UNCHARGED_APEX_PX * 1.2);
    });
  });

  it("R7 ボンク clears the ouch flash without locking later simulation steps", async () => {
    const bar = [
      { x: 190, y: 245 },
      { x: 210, y: 245 },
      { x: 210, y: 260 },
      { x: 190, y: 260 },
    ];
    const sim = await createPogoSimulation({
      ...config(),
      terrain: [
        { closed: false, points: flatPad() },
        { closed: true, points: bar },
      ],
    });
    try {
      let sawOuch = false;
      let stepsDuringOuch = 0;
      let stepsAfterOuch = 0;
      for (let step = 0; step < 1200; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, INPUT_NONE);
        if (snapshot.ouch) {
          sawOuch = true;
          stepsDuringOuch += 1;
          continue;
        }
        if (sawOuch) {
          stepsAfterOuch += 1;
        }
      }
      expect(sawOuch).toBe(true);
      expect(stepsDuringOuch).toBeGreaterThan(0);
      expect(stepsAfterOuch).toBeGreaterThan(10);
    } finally {
      sim.destroy();
    }
  });

  it("runs the fixed step at 120Hz and exposes the terrain polylines", async () => {
    await withSim((sim) => {
      const start = sim.step(FIXED_STEP_MS, INPUT_NONE).physicsStepCount;
      for (let step = 0; step < FIXED_STEP_HZ; step += 1) {
        sim.step(FIXED_STEP_MS, INPUT_NONE);
      }
      const snapshot = sim.step(FIXED_STEP_MS, INPUT_NONE);
      expect(snapshot.physicsStepCount).toBe(start + FIXED_STEP_HZ + 1);
      expect(snapshot.fixedStepHz).toBe(FIXED_STEP_HZ);
      expect(sim.getTerrainPolylines()).toHaveLength(1);
    });
  });
});

describe("R5 接地チャージのリリース", () => {
  it("R5 接地チャージ 4tick保持は部分的、7tick保持はフルチャージの到達高になる", async () => {
    const partial = await releaseHopApexPx(4);
    const full = await releaseHopApexPx(7);
    expect(partial).toBeLessThan(CHARGED_APEX_PX * 0.9);
    expect(full).toBeCloseTo(CHARGED_APEX_PX, -1);
    expect(full).toBeGreaterThan(partial);
  });
});
