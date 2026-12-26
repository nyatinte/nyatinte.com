import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  CHARGED_APEX_PX,
  GRAVITY_PX_PER_SEC2,
  REPORT_PX_PER_M,
} from "./constants";
import {
  physicsVelocityToStage,
  stageVelocityToPhysics,
  type Point2D,
} from "./coords";
import { stepPogo } from "./cycle";
import { apexSpeedPxPerSec } from "./launch";
import { loadPhysics } from "./physics-load";
import { createPogoWorld, type PogoWorld } from "./pogo-world";
import { createSimulationState, type SimulationState } from "./simulate-state";
import type { PogoSimulationConfig } from "./simulate-types";
import { defaultTunables } from "./tune";

const NO_INPUT = { jump: false, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 2000, maxY: 2000, minX: -2000, minY: -2000 };
const CONFIG: PogoSimulationConfig = {
  goalZone: GOAL_ZONE,
  spawn: { x: 0, y: 0 },
  stageBounds: STAGE_BOUNDS,
  terrain: [],
};

function launchVelocity(stageVelocity: Point2D): PogoWorld {
  const world = createPogoWorld(physicsModule!, CONFIG);
  world.setKinematics(stageVelocityToPhysics(stageVelocity), 0);
  return world;
}

let physicsModule: Awaited<ReturnType<typeof loadPhysics>> | null = null;

function createAirState(): SimulationState {
  return createSimulationState();
}

function measureApexPx(heightM: number): number {
  const speedPxPerSec = apexSpeedPxPerSec(heightM * REPORT_PX_PER_M);
  const rig = launchVelocity({ x: 0, y: -speedPxPerSec });
  const state = createAirState();
  try {
    const startY = rig.torsoPose().y;
    let minY = startY;
    for (let step = 0; step < 1200; step += 1) {
      stepPogo(rig, CONFIG, state, NO_INPUT, defaultTunables());
      const y = rig.torsoPose().y;
      minY = Math.min(minY, y);
      if (step > 5 && y > minY + 5) {
        break;
      }
    }
    return startY - minY;
  } finally {
    rig.destroy();
  }
}

describe("S1 空気抵抗 頂点高度の再較正", () => {
  for (const heightM of [5, 7, 10, 20, 40]) {
    it(`S1 空気抵抗 ${heightM}mの垂直発射が${heightM}mに一致する`, () => {
      const actualPx = measureApexPx(heightM);
      const targetPx = heightM * REPORT_PX_PER_M;
      const error = Math.abs(actualPx - targetPx) / targetPx;
      expect(
        error,
        `heightM=${heightM} target=${targetPx}px actual=${actualPx}px error=${error}`,
      ).toBeLessThan(0.01);
    });
  }
});

describe("S1 空気抵抗 水平減衰", () => {
  it("S1 空気抵抗 45度5mホップは着地水平速度が発射時の90%以下になり抵抗なしより短く着地する", () => {
    const speedPxPerSec = apexSpeedPxPerSec(CHARGED_APEX_PX);
    const component = speedPxPerSec / Math.SQRT2;
    const rig = launchVelocity({ x: component, y: -component });
    const state = createAirState();
    try {
      const start = rig.torsoPose();
      let landingX = Number.NaN;
      let landingVx = Number.NaN;
      for (let step = 0; step < 1200; step += 1) {
        stepPogo(rig, CONFIG, state, NO_INPUT, defaultTunables());
        const pose = rig.torsoPose();
        if (step > 1 && pose.y >= start.y) {
          landingX = pose.x - start.x;
          landingVx = physicsVelocityToStage(rig.torsoBody.linvel()).x;
          break;
        }
      }
      expect(Number.isFinite(landingVx), "landing not found").toBe(true);
      const ratio = landingVx / component;
      expect(
        ratio,
        `launchVx=${component} landingVx=${landingVx} ratio=${ratio}`,
      ).toBeLessThanOrEqual(0.9);
      const noDragDistance =
        (speedPxPerSec * speedPxPerSec) / GRAVITY_PX_PER_SEC2;
      const distanceRatio = landingX / noDragDistance;
      expect(
        distanceRatio,
        `dragX=${landingX} noDragX=${noDragDistance} ratio=${distanceRatio}`,
      ).toBeLessThanOrEqual(0.95);
    } finally {
      rig.destroy();
    }
  });
});

beforeAll(async () => {
  physicsModule = await loadPhysics();
});
