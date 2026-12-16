import { describe, expect, it } from "vite-plus/test";
import {
  FIXED_STEP_HZ,
  FIXED_STEP_SEC,
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
  ROTATION_RAMP_SEC,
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

  it("R6 回転慣性 離鍵後は0.30秒で減速して静止し行き過ぎない", () => {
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

  it("R6 回転慣性 逆入力はまず解除減速で0まで下がりその後加速して反転する", () => {
    const dtSec = 0.01;
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    degPerSec = stepAngularVelocity(degPerSec, -1, dtSec, MODEL);
    expect(degPerSec).toBeCloseTo(
      ROTATION_MAX_DEG_PER_SEC - ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * dtSec,
      6,
    );

    const brakeSteps = Math.ceil(
      ROTATION_MAX_DEG_PER_SEC / (ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * dtSec),
    );
    for (let i = 1; i < brakeSteps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, -1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(0, 6);

    const windupSteps = Math.ceil(
      ROTATION_MAX_DEG_PER_SEC / (ROTATION_ACCEL_DEG_PER_SEC2 * dtSec),
    );
    for (let i = 0; i < windupSteps; i += 1) {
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
  it("R6 回転慣性 立ち上がり0.18秒と慣性減速2000度毎秒二乗と最大600度毎秒を持つ", () => {
    expect(ROTATION_RAMP_SEC).toBe(0.18);
    expect(ROTATION_MAX_DEG_PER_SEC).toBe(600);
    expect(ROTATION_ACCEL_DEG_PER_SEC2).toBeCloseTo(
      ROTATION_MAX_DEG_PER_SEC / 0.18,
      9,
    );
    expect(ROTATION_RELEASE_DECEL_DEG_PER_SEC2).toBe(2000);
  });
});

describe("S3 回転 120Hzステップ", () => {
  it("S3 回転 静止から0.18秒以内に600deg/sへ到達する", () => {
    let degPerSec = 0;
    let steps = 0;
    const limit = Math.ceil(ROTATION_RAMP_SEC * FIXED_STEP_HZ) + 1;
    while (degPerSec < ROTATION_MAX_DEG_PER_SEC && steps < limit) {
      degPerSec = stepAngularVelocity(degPerSec, 1, FIXED_STEP_SEC, MODEL);
      steps += 1;
    }
    expect(degPerSec).toBe(ROTATION_MAX_DEG_PER_SEC);
    expect(
      Math.abs(steps / FIXED_STEP_HZ - ROTATION_RAMP_SEC),
    ).toBeLessThanOrEqual(FIXED_STEP_SEC + 1e-9);
  });

  it("S3 回転 離鍵後も回転し0.30秒以内に0へ収まり約90度惰走する", () => {
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    let coastDeg = 0;
    let steps = 0;
    while (degPerSec > 0 && steps < 100) {
      degPerSec = stepAngularVelocity(degPerSec, 0, FIXED_STEP_SEC, MODEL);
      coastDeg += degPerSec * FIXED_STEP_SEC;
      steps += 1;
    }
    expect(degPerSec).toBe(0);
    expect(coastDeg).toBeGreaterThan(90 * 0.85);
    expect(coastDeg).toBeLessThan(90 * 1.15);
    expect(steps / FIXED_STEP_HZ).toBeLessThanOrEqual(
      ROTATION_MAX_DEG_PER_SEC / ROTATION_RELEASE_DECEL_DEG_PER_SEC2 +
        FIXED_STEP_SEC +
        1e-9,
    );
  });

  it("S3 回転 逆入力で0.30秒で0を通過し0.48秒以内に-600へ反転する", () => {
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    let steps = 0;
    let zeroCrossStep: number | null = null;
    let previous = degPerSec;
    while (degPerSec > -ROTATION_MAX_DEG_PER_SEC && steps < 200) {
      degPerSec = stepAngularVelocity(degPerSec, -1, FIXED_STEP_SEC, MODEL);
      expect(degPerSec).toBeLessThanOrEqual(previous);
      previous = degPerSec;
      steps += 1;
      if (zeroCrossStep === null && degPerSec <= 0) {
        zeroCrossStep = steps;
      }
    }
    expect(degPerSec).toBe(-ROTATION_MAX_DEG_PER_SEC);
    expect(zeroCrossStep).not.toBeNull();
    expect(
      Math.abs(
        zeroCrossStep! / FIXED_STEP_HZ -
          ROTATION_MAX_DEG_PER_SEC / ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
      ),
    ).toBeLessThanOrEqual(FIXED_STEP_SEC + 1e-9);
    expect(
      Math.abs(
        steps / FIXED_STEP_HZ -
          (ROTATION_MAX_DEG_PER_SEC / ROTATION_RELEASE_DECEL_DEG_PER_SEC2 +
            ROTATION_RAMP_SEC),
      ),
    ).toBeLessThanOrEqual(FIXED_STEP_SEC + 1e-9);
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
