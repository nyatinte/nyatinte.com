import { describe, expect, it } from "vite-plus/test";
import {
  AIR_DRAG_Y_PER_SEC,
  BP_APEX_TABLE_M,
  BOOST_BP_BONUS,
  BOOST_POWER_MAX,
  BOOST_POWER_NORMAL_FLOOR,
  CONSECUTIVE_BOOST_BP_BONUS,
  LAUNCH_NORMAL_WEIGHT,
  LAUNCH_STICK_WEIGHT,
  GRAVITY_PX_PER_SEC2,
  REPORT_GRAVITY_M_PER_SEC2,
  REPORT_PX_PER_M,
} from "./constants";
import {
  apexHeightMFromBp,
  apexSpeedPxPerSec,
  computeBoostPower,
  computeLaunchBp,
  computeLaunchDirection,
} from "./launch";

const fallSpeedPxPerSec = (meters: number): number =>
  Math.sqrt(2 * REPORT_GRAVITY_M_PER_SEC2 * meters) * REPORT_PX_PER_M;

describe("R1 射出角", () => {
  const UP = { x: 0, y: 1 };
  const STICK_AXIS = { x: 0, y: 1 };

  it("R1 射出角 平地で傾けた機体軸を法線側へ寄せる", () => {
    const tilted = { x: 0.6, y: 0.8 };
    const direction = computeLaunchDirection(tilted, UP);
    const raw = {
      x: LAUNCH_STICK_WEIGHT * tilted.x + LAUNCH_NORMAL_WEIGHT * UP.x,
      y: LAUNCH_STICK_WEIGHT * tilted.y + LAUNCH_NORMAL_WEIGHT * UP.y,
    };
    const length = Math.hypot(raw.x, raw.y);
    expect(direction.x).toBeCloseTo(raw.x / length, 9);
    expect(direction.y).toBeCloseTo(raw.y / length, 9);
    expect(direction.x).toBeLessThan(tilted.x);
  });

  it("R1 射出角 45度斜面で垂直の機体軸が8.0度押される", () => {
    const slopeNormal = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    const direction = computeLaunchDirection(STICK_AXIS, slopeNormal);
    const pushedDeg = (Math.atan2(direction.x, direction.y) * 180) / Math.PI;
    const formulaDeg =
      (Math.atan(
        (LAUNCH_NORMAL_WEIGHT * Math.SQRT1_2) /
          (LAUNCH_STICK_WEIGHT + LAUNCH_NORMAL_WEIGHT * Math.SQRT1_2),
      ) *
        180) /
      Math.PI;
    expect(pushedDeg).toBeCloseTo(formulaDeg, 6);
    expect(Math.abs(pushedDeg - 8.0)).toBeLessThan(0.05);
    expect(direction.x).toBeGreaterThan(0);
    expect(Math.hypot(direction.x, direction.y)).toBeCloseTo(1, 9);
  });

  it("R1 射出角 壁と天井にも同じ合成式を使う", () => {
    const wallNormal = { x: 1, y: 0 };
    const ceilingNormal = { x: 0, y: -1 };
    const wall = computeLaunchDirection(STICK_AXIS, wallNormal);
    const wallRaw = {
      x: LAUNCH_STICK_WEIGHT * STICK_AXIS.x + LAUNCH_NORMAL_WEIGHT,
      y: LAUNCH_STICK_WEIGHT * STICK_AXIS.y,
    };
    const wallLength = Math.hypot(wallRaw.x, wallRaw.y);
    expect(wall.x).toBeCloseTo(wallRaw.x / wallLength, 9);
    expect(wall.y).toBeCloseTo(wallRaw.y / wallLength, 9);

    const tilted = { x: 0.6, y: 0.8 };
    const ceiling = computeLaunchDirection(tilted, ceilingNormal);
    const ceilingRaw = {
      x: LAUNCH_STICK_WEIGHT * tilted.x,
      y: LAUNCH_STICK_WEIGHT * tilted.y - LAUNCH_NORMAL_WEIGHT,
    };
    const ceilingLength = Math.hypot(ceilingRaw.x, ceilingRaw.y);
    expect(ceiling.x).toBeCloseTo(ceilingRaw.x / ceilingLength, 9);
    expect(ceiling.y).toBeCloseTo(ceilingRaw.y / ceilingLength, 9);
    expect(ceiling.y).toBeLessThan(tilted.y);
  });

  it("R1 射出角 平地で真上なら機体軸のまま", () => {
    const direction = computeLaunchDirection(STICK_AXIS, UP);
    expect(direction.x).toBeCloseTo(0, 9);
    expect(direction.y).toBeCloseTo(1, 9);
  });
});

describe("S1 空気抵抗 頂点速度", () => {
  it("S1 空気抵抗 頂点速度が垂直線形抵抗込みの到達高式を満たす", () => {
    const k = AIR_DRAG_Y_PER_SEC;
    const g = GRAVITY_PX_PER_SEC2;
    for (const [, heightM] of BP_APEX_TABLE_M) {
      const apexPx = heightM * REPORT_PX_PER_M;
      const speed = apexSpeedPxPerSec(apexPx);
      const solvedPx =
        speed / k - (g / (k * k)) * Math.log(1 + (k * speed) / g);
      expect(solvedPx).toBeCloseTo(apexPx, 6);
    }
  });
});

describe("R3 非線形ブースト数式", () => {
  it("R3 非線形ブースト数式 ドラッグ込み75m落下の合成速度でBP276になる", () => {
    const dragFallSpeedPxPerSec = 67.26501638239081 * REPORT_PX_PER_M;
    expect(computeBoostPower(dragFallSpeedPxPerSec)).toBeCloseTo(276, 1);
  });

  it("R3 非線形ブースト数式 5m落下は約90BPになる", () => {
    const bp = computeBoostPower(fallSpeedPxPerSec(5));
    expect(Math.abs(bp - 90)).toBeLessThanOrEqual(6);
  });

  it("R3 非線形ブースト数式 水平速度を加えた2D合成速度でBPが上がる", () => {
    const verticalPxPerSec = fallSpeedPxPerSec(5);
    const vertical = computeBoostPower(verticalPxPerSec);
    const diagonal = computeBoostPower(
      Math.hypot(verticalPxPerSec, verticalPxPerSec),
    );
    expect(diagonal).toBeGreaterThan(vertical);
  });

  it("R3 非線形ブースト数式 通常90BPと単発120BPと連続135BPの床を持つ", () => {
    const input = { consecutiveBoost: false, impactSpeedPxPerSec: 0 };
    expect(computeLaunchBp({ ...input, boosted: false })).toBe(
      BOOST_POWER_NORMAL_FLOOR,
    );
    expect(computeLaunchBp({ ...input, boosted: true })).toBe(
      BOOST_POWER_NORMAL_FLOOR + BOOST_BP_BONUS,
    );
    expect(
      computeLaunchBp({ ...input, boosted: true, consecutiveBoost: true }),
    ).toBe(BOOST_POWER_NORMAL_FLOOR + CONSECUTIVE_BOOST_BP_BONUS);
  });

  it("R3 非線形ブースト数式 落下BPにブーストボーナスを加算し300で上限にする", () => {
    const impactSpeedPxPerSec = 40 * REPORT_PX_PER_M;
    const fallBp = computeBoostPower(impactSpeedPxPerSec);
    expect(fallBp).toBeGreaterThan(BOOST_POWER_NORMAL_FLOOR);
    expect(fallBp).toBeLessThan(BOOST_POWER_MAX - CONSECUTIVE_BOOST_BP_BONUS);
    expect(
      computeLaunchBp({
        boosted: false,
        consecutiveBoost: false,
        impactSpeedPxPerSec,
      }),
    ).toBeCloseTo(fallBp, 9);
    expect(
      computeLaunchBp({
        boosted: true,
        consecutiveBoost: false,
        impactSpeedPxPerSec,
      }),
    ).toBeCloseTo(fallBp + BOOST_BP_BONUS, 9);
    expect(
      computeLaunchBp({
        boosted: true,
        consecutiveBoost: true,
        impactSpeedPxPerSec,
      }),
    ).toBeCloseTo(fallBp + CONSECUTIVE_BOOST_BP_BONUS, 9);
    const deepImpactSpeedPxPerSec = 67.26501638239081 * REPORT_PX_PER_M;
    expect(
      computeLaunchBp({
        boosted: true,
        consecutiveBoost: true,
        impactSpeedPxPerSec: deepImpactSpeedPxPerSec,
      }),
    ).toBe(BOOST_POWER_MAX);
  });

  it("R3 非線形ブースト数式 到達高テーブルの6点をそのまま返し間を線形補間する", () => {
    for (const [bp, heightM] of BP_APEX_TABLE_M) {
      expect(apexHeightMFromBp(bp)).toBeCloseTo(heightM, 9);
    }
    expect(apexHeightMFromBp(105)).toBeCloseTo(6, 9);
    expect(apexHeightMFromBp(300)).toBeCloseTo(57, 9);
  });
});
