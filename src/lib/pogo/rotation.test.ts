import { describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_SEC,
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_DECEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
} from "./constants";
import { lerpAngleShortArc, lerpPose } from "./coords";
import {
  alignGroundedAngle,
  applyStickLock,
  stepAngularVelocity,
} from "./rotation";

const DEG_TO_RAD = Math.PI / 180;

describe("S3 回転のなめらかな加減速", () => {
  it("押下で徐々に加速し最大角速度で頭打ち、離鍵で徐々に減速して0になる", () => {
    expect(ROTATION_MAX_DEG_PER_SEC).toBe(500);
    const firstStep = stepAngularVelocity(0, 1);
    expect(firstStep).toBe(ROTATION_ACCEL_DEG_PER_SEC2 * FIXED_STEP_SEC);
    expect(firstStep).toBeLessThan(ROTATION_MAX_DEG_PER_SEC);

    let velocity = 0;
    for (let step = 0; step < 30; step += 1) {
      velocity = stepAngularVelocity(velocity, 1);
    }
    expect(velocity).toBe(ROTATION_MAX_DEG_PER_SEC);

    const afterRelease = stepAngularVelocity(velocity, 0);
    expect(afterRelease).toBe(
      ROTATION_MAX_DEG_PER_SEC - ROTATION_DECEL_DEG_PER_SEC2 * FIXED_STEP_SEC,
    );
    expect(afterRelease).toBeGreaterThanOrEqual(0);
    let stopped = afterRelease;
    for (let step = 0; step < 30; step += 1) {
      stopped = stepAngularVelocity(stopped, 0);
    }
    expect(stopped).toBe(0);
    expect(stepAngularVelocity(0, 0.5)).toBeGreaterThan(0);
    expect(stepAngularVelocity(0, 2)).toBeGreaterThan(0);
  });

  it("坂に立つと入力なしで地面の法線方向へ自然に傾く", () => {
    const slopeNormal = { x: -0.5, y: 0.866 };
    const first = alignGroundedAngle(0, slopeNormal);
    expect(first).toBeLessThan(0);
    expect(first).toBeGreaterThan(-0.1);
    let angle = 0;
    for (let step = 0; step < 120; step += 1) {
      angle = alignGroundedAngle(angle, slopeNormal);
    }
    expect(angle).toBeCloseTo(Math.atan2(-0.5, 0.866), 2);
  });
});

describe("pose interpolation", () => {
  it("takes the short arc across the wrap point", () => {
    const from = 170 * DEG_TO_RAD;
    const to = -170 * DEG_TO_RAD;
    const halfway = lerpAngleShortArc(from, to, 0.5);
    expect(Math.abs(halfway)).toBeCloseTo(Math.PI, 6);
  });

  it("interpolates position and angle between physics states", () => {
    const pose = lerpPose(
      { angleRad: 0, x: 0, y: 0 },
      { angleRad: Math.PI / 2, x: 10, y: 20 },
      0.5,
    );
    expect(pose.x).toBe(5);
    expect(pose.y).toBe(10);
    expect(pose.angleRad).toBeCloseTo(Math.PI / 4, 6);
  });
});

describe("S1 スティックロック 壁と天井", () => {
  const RIGHT_WALL = [{ x: -1, y: 0 }];
  const LEFT_WALL = [{ x: 1, y: 0 }];
  const CEILING = [{ x: 0, y: 1 }];
  const INTO_RIGHT_WALL = { x: 1, y: 0 };
  const AWAY_FROM_RIGHT_WALL = { x: -1, y: 0 };
  const PARALLEL_TO_WALL = { x: 0, y: 1 };
  const INTO_CEILING = { x: 0, y: -1 };
  const AWAY_FROM_CEILING = { x: 0, y: 1 };
  const PARALLEL_TO_CEILING = { x: 1, y: 0 };

  it("S1 スティックロック 壁へ向かう速度では角速度を0にし壁へ押す入力を無視する", () => {
    expect(applyStickLock(180, 1, INTO_RIGHT_WALL, RIGHT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
    expect(applyStickLock(0, 1, INTO_RIGHT_WALL, RIGHT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
    expect(applyStickLock(180, 0, INTO_RIGHT_WALL, RIGHT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
  });

  it("S1 スティックロック 壁へ向かう速度でも離れる入力は残し角速度だけ0にする", () => {
    expect(applyStickLock(200, -1, INTO_RIGHT_WALL, RIGHT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: -1,
    });
  });

  it("S1 スティックロック 壁から離れる・平行ならロックしない", () => {
    expect(applyStickLock(180, 1, AWAY_FROM_RIGHT_WALL, RIGHT_WALL)).toEqual({
      angularDegPerSec: 180,
      inputDir: 1,
    });
    expect(applyStickLock(180, 1, PARALLEL_TO_WALL, RIGHT_WALL)).toEqual({
      angularDegPerSec: 180,
      inputDir: 1,
    });
    expect(applyStickLock(180, 1, PARALLEL_TO_WALL, LEFT_WALL)).toEqual({
      angularDegPerSec: 180,
      inputDir: 1,
    });
  });

  it("S1 スティックロック 天井へ向かう速度では角速度と回転入力を0にし離脱・平行ならロックしない", () => {
    expect(applyStickLock(240, 0, INTO_CEILING, CEILING)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
    expect(applyStickLock(240, 1, INTO_CEILING, CEILING)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
    expect(applyStickLock(240, -1, INTO_CEILING, CEILING)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
    expect(applyStickLock(240, 1, AWAY_FROM_CEILING, CEILING)).toEqual({
      angularDegPerSec: 240,
      inputDir: 1,
    });
    expect(applyStickLock(240, 1, PARALLEL_TO_CEILING, CEILING)).toEqual({
      angularDegPerSec: 240,
      inputDir: 1,
    });
  });

  it("S1 スティックロック 複数法線では接近中の壁に押す入力だけを抑止する", () => {
    expect(
      applyStickLock(200, -1, INTO_RIGHT_WALL, [RIGHT_WALL[0], LEFT_WALL[0]]),
    ).toEqual({
      angularDegPerSec: 0,
      inputDir: -1,
    });
  });
});
