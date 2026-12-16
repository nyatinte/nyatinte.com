import { describe, expect, it } from "vite-plus/test";
import {
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
  ROTATION_RAMP_SEC,
  ROTATION_RELEASE_COAST_SEC,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
} from "./constants";
import { lerpAngleShortArc, lerpPose } from "./coords";
import {
  applyStickLock,
  stepAngularVelocity,
  type RotationModel,
} from "./rotation";

const MODEL: RotationModel = {
  accelDegPerSec2: ROTATION_ACCEL_DEG_PER_SEC2,
  maxDegPerSec: ROTATION_MAX_DEG_PER_SEC,
  releaseDecelDegPerSec2: ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
};

const DEG_TO_RAD = Math.PI / 180;

describe("R6 回転慣性 stepAngularVelocity", () => {
  it("R6 回転慣性 0.18秒の立ち上がりで最大角速度に達しそこで止まる", () => {
    let degPerSec = 0;
    const dtSec = 0.01;
    const rampSteps = Math.ceil(ROTATION_RAMP_SEC / dtSec);
    for (let i = 0; i < rampSteps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(ROTATION_MAX_DEG_PER_SEC, 6);

    for (let i = 0; i < 10; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 1, dtSec, MODEL);
    }
    expect(degPerSec).toBe(ROTATION_MAX_DEG_PER_SEC);
  });

  it("R6 回転慣性 離鍵後は0.12秒で減速して静止し行き過ぎない", () => {
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    const dtSec = 0.01;
    const releaseSteps = Math.ceil(
      ROTATION_MAX_DEG_PER_SEC / (ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * dtSec),
    );
    for (let i = 0; i < releaseSteps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 0, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(0, 6);

    degPerSec = stepAngularVelocity(0, 0, 0.1, MODEL);
    expect(degPerSec).toBe(0);
  });

  it("R6 回転慣性 逆入力でゼロを越えて反転する", () => {
    const dtSec = ROTATION_RAMP_SEC / 2;
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    for (let i = 0; i < 2; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, -1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(0, 6);

    for (let i = 0; i < 2; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, -1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(-ROTATION_MAX_DEG_PER_SEC, 6);
  });

  it("R6 回転慣性 アナログ入力に比例した目標速度になる", () => {
    let degPerSec = 0;
    const dtSec = 0.01;
    const steps = Math.ceil(ROTATION_RAMP_SEC / dtSec) + 10;
    for (let i = 0; i < steps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 0.5, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(ROTATION_MAX_DEG_PER_SEC / 2, 6);
  });

  it("R6 回転慣性 最大超過の回転は目標へ戻る", () => {
    const fast = ROTATION_MAX_DEG_PER_SEC * 2;
    const eased = stepAngularVelocity(fast, 0, 0.01, MODEL);
    expect(eased).toBeGreaterThan(ROTATION_MAX_DEG_PER_SEC);
    expect(eased).toBe(fast - ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * 0.01);

    const towardMax = stepAngularVelocity(fast, 1, 0.01, MODEL);
    expect(towardMax).toBeLessThan(fast);
    expect(towardMax).toBeGreaterThan(ROTATION_MAX_DEG_PER_SEC);
  });
});

describe("R6 回転慣性 定数", () => {
  it("R6 回転慣性 立ち上がり0.18秒と慣性0.12秒と最大328度毎秒を持つ", () => {
    expect(ROTATION_RAMP_SEC).toBe(0.18);
    expect(ROTATION_RELEASE_COAST_SEC).toBe(0.12);
    expect(ROTATION_MAX_DEG_PER_SEC).toBeGreaterThanOrEqual(120);
    expect(ROTATION_MAX_DEG_PER_SEC).toBeLessThanOrEqual(360);
    expect(ROTATION_ACCEL_DEG_PER_SEC2).toBeCloseTo(
      ROTATION_MAX_DEG_PER_SEC / 0.18,
      9,
    );
    expect(ROTATION_RELEASE_DECEL_DEG_PER_SEC2).toBeCloseTo(
      ROTATION_MAX_DEG_PER_SEC / 0.12,
      9,
    );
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

describe("R7 ボンク スティックロック", () => {
  const RIGHT_WALL = [{ x: -1, y: 0 }];
  const LEFT_WALL = [{ x: 1, y: 0 }];

  it("R7 ボンク 壁に接したまま壁へ押す回転は角速度を0にして入力を無視する", () => {
    const locked = applyStickLock(180, 1, RIGHT_WALL);
    expect(locked.angularDegPerSec).toBe(0);
    expect(locked.inputDir).toBe(0);
    expect(applyStickLock(0, 1, RIGHT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: 0,
    });
  });

  it("R7 ボンク 壁から離れる回転は許可する", () => {
    expect(applyStickLock(0, -1, RIGHT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: -1,
    });
    expect(applyStickLock(0, 1, LEFT_WALL)).toEqual({
      angularDegPerSec: 0,
      inputDir: 1,
    });
  });

  it("R7 ボンク 壁へ向かう既存の角速度は0にして離れる入力で再加速できる", () => {
    const locked = applyStickLock(200, -1, RIGHT_WALL);
    expect(locked.angularDegPerSec).toBe(0);
    expect(locked.inputDir).toBe(-1);
  });
});
