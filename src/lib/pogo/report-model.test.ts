import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import {
  BOOST_POWER_MAX,
  BP_APEX_TABLE_M,
  FIXED_STEP_MS,
  REPORT_GRAVITY_M_PER_SEC2,
  REPORT_PX_PER_M,
} from "./constants";
import type { Point2D } from "./coords";
import { loadRapier } from "./rapier-load";
import { createPogoSimulation } from "./simulate";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";

const PAD_Y = 300;
const NONE: PogoInputState = { jump: false, left: false, right: false };
const HOLD: PogoInputState = { jump: true, left: false, right: false };
const GOAL_ZONE = { maxX: 0, maxY: 0, minX: 0, minY: 0 };
const STAGE_BOUNDS = { maxX: 1760, maxY: 3500, minX: 80, minY: -3000 };

function config(spawn: Point2D): PogoSimulationConfig {
  return {
    goalZone: GOAL_ZONE,
    spawn,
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

function fallDropPxForBp(bp: number): number {
  if (bp <= 90) {
    return 0;
  }
  const fallM = 75 * Math.pow(bp / BOOST_POWER_MAX, 2 / 0.925);
  return fallM * REPORT_PX_PER_M;
}

beforeAll(async () => {
  await loadRapier();
});

describe("R1-R7 定理数契約", () => {
  it("R1-R7 定理数契約 constants.ts にimportとコメントがない", () => {
    const source = readFileSync(
      new URL("./constants.ts", import.meta.url),
      "utf8",
    );
    expect(source).not.toMatch(/^import\s/m);
    expect(source).not.toMatch(/\/\//);
    expect(source).not.toMatch(/\/\*/);
    expect(source).not.toMatch(/\bclass\s/);
  });
});

describe("R4 4G重力", () => {
  it("R4 4G重力 57m落下の時間が1.7秒になる", async () => {
    const dropPx = 57 * REPORT_PX_PER_M;
    const sim = await createPogoSimulation(
      config({ x: 200, y: PAD_Y - dropPx }),
    );
    try {
      let elapsedMs = 0;
      for (let step = 0; step < 400; step += 1) {
        const snapshot = sim.step(FIXED_STEP_MS, NONE);
        elapsedMs += FIXED_STEP_MS;
        if (snapshot.grounded) {
          break;
        }
      }
      const expectedMs = 1700;
      expect(Math.abs(elapsedMs - expectedMs) / expectedMs).toBeLessThanOrEqual(
        0.02,
      );
      expect(REPORT_GRAVITY_M_PER_SEC2).toBeCloseTo(39.446, 3);
    } finally {
      sim.destroy();
    }
  });
});

describe("R3 非線形ブースト数式 実シミュレーション", () => {
  for (const [bp, heightM] of BP_APEX_TABLE_M) {
    it(`R3 非線形ブースト数式 ${bp}BPの到達高が${heightM}mテーブルに5%以内で一致する`, async () => {
      const dropPx = fallDropPxForBp(bp);
      const sim = await createPogoSimulation(
        config({ x: 200, y: PAD_Y - dropPx }),
      );
      try {
        const groundBodyY = PAD_Y - 5 - 46;
        let sawGround = false;
        let leftGround = false;
        let minBodyY = Number.POSITIVE_INFINITY;
        for (let step = 0; step < 2400; step += 1) {
          const snapshot = sim.step(FIXED_STEP_MS, HOLD);
          if (snapshot.grounded) {
            if (leftGround) {
              break;
            }
            sawGround = true;
            continue;
          }
          if (sawGround) {
            leftGround = true;
            minBodyY = Math.min(minBodyY, snapshot.body.y);
          }
        }
        expect(leftGround).toBe(true);
        const apexM = (groundBodyY - minBodyY) / REPORT_PX_PER_M;
        const error = Math.abs(apexM - heightM) / heightM;
        expect(error, `apex=${apexM}m target=${heightM}m`).toBeLessThanOrEqual(
          0.05,
        );
      } finally {
        sim.destroy();
      }
    });
  }
});
