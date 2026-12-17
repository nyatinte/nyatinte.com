import { describe, expect, it } from "vite-plus/test";
import { ROTATION_MAX_DEG_PER_SEC } from "./constants";
import { lerpAngleShortArc, lerpPose } from "./coords";
import { applyStickLock, stepAngularVelocity } from "./rotation";

const DEG_TO_RAD = Math.PI / 180;

describe("S3 ゼロ慣性回転 stepAngularVelocity", () => {
  it("押下で即座に最大角速度になり離鍵で即座に0になる", () => {
    expect(ROTATION_MAX_DEG_PER_SEC).toBe(500);
    expect(stepAngularVelocity(1)).toBe(ROTATION_MAX_DEG_PER_SEC);
    expect(stepAngularVelocity(-1)).toBe(-ROTATION_MAX_DEG_PER_SEC);
    expect(stepAngularVelocity(0)).toBe(0);
    expect(stepAngularVelocity(0.5)).toBe(ROTATION_MAX_DEG_PER_SEC * 0.5);
    expect(stepAngularVelocity(2)).toBe(ROTATION_MAX_DEG_PER_SEC);
    expect(stepAngularVelocity(-2)).toBe(-ROTATION_MAX_DEG_PER_SEC);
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
