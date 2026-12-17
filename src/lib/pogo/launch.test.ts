import { describe, expect, it } from "vite-plus/test";
import {
  AIR_DRAG_Y_PER_SEC,
  BOOST_MIN_APEX_M,
  BOOST_REBOUND_HEIGHT_RATIO,
  CHARGED_APEX_M,
  GRAVITY_PX_PER_SEC2,
  LAUNCH_NORMAL_WEIGHT,
  LAUNCH_STICK_WEIGHT,
  NORMAL_REBOUND_HEIGHT_RATIO,
  REPORT_PX_PER_M,
  UNCHARGED_APEX_PX,
} from "./constants";
import {
  apexSpeedPxPerSec,
  computeLaunchDirection,
  computeLaunchSpeedPxPerSec,
  fallHeightPxFromSpeed,
} from "./launch";

function fallSpeedAtHeightPx(heightPx: number): number {
  const g = GRAVITY_PX_PER_SEC2;
  let low = 0;
  let high = Math.sqrt(2 * g * heightPx);
  while (fallHeightPxFromSpeed(high) < heightPx) {
    high *= 2;
  }
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2;
    if (fallHeightPxFromSpeed(mid) < heightPx) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

function apexFromSpeedPx(speedPxPerSec: number): number {
  const k = AIR_DRAG_Y_PER_SEC;
  const g = GRAVITY_PX_PER_SEC2;
  return (
    speedPxPerSec / k - (g / (k * k)) * Math.log(1 + (k * speedPxPerSec) / g)
  );
}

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

describe("S1 空気抵抗 頂点速度と落下高さ", () => {
  it("S1 空気抵抗 頂点速度が垂直線形抵抗込みの到達高式を満たす", () => {
    for (const heightM of [5, 7, 10, 25, 40]) {
      const apexPx = heightM * REPORT_PX_PER_M;
      const speed = apexSpeedPxPerSec(apexPx);
      expect(apexFromSpeedPx(speed)).toBeCloseTo(apexPx, 6);
    }
  });

  it("fallHeightPxFromSpeed が空気抵抗込み落下の高さを復元する", () => {
    expect(fallHeightPxFromSpeed(0)).toBe(0);
    for (const heightM of [5, 10, 25]) {
      const targetPx = heightM * REPORT_PX_PER_M;
      const impactSpeed = fallSpeedAtHeightPx(targetPx);
      expect(fallHeightPxFromSpeed(impactSpeed)).toBeCloseTo(targetPx, 4);
    }
  });
});

describe("S4 収束ブースト発射速度", () => {
  it("無チャージは UNCHARGED_APEX_PX、通常チャージ床は 5m、ブースト床は 6m になる", () => {
    const uncharged = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 0,
      impactSpeedPxPerSec: 0,
    });
    const charged = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 1,
      impactSpeedPxPerSec: 0,
    });
    const boosted = computeLaunchSpeedPxPerSec({
      boosted: true,
      chargeLevel: 1,
      impactSpeedPxPerSec: 0,
    });
    expect(apexFromSpeedPx(uncharged)).toBeCloseTo(UNCHARGED_APEX_PX, 5);
    expect(apexFromSpeedPx(charged)).toBeCloseTo(
      CHARGED_APEX_M * REPORT_PX_PER_M,
      5,
    );
    expect(apexFromSpeedPx(boosted)).toBeCloseTo(
      BOOST_MIN_APEX_M * REPORT_PX_PER_M,
      5,
    );
  });

  it("高さ H からの落下後ブーストはチェイン加算せず BOOST_REBOUND_HEIGHT_RATIO 倍に戻る", () => {
    const dropPx = 25 * REPORT_PX_PER_M;
    const impactSpeed = fallSpeedAtHeightPx(dropPx);
    const boostedSpeed = computeLaunchSpeedPxPerSec({
      boosted: true,
      chargeLevel: 1,
      impactSpeedPxPerSec: impactSpeed,
    });
    expect(apexFromSpeedPx(boostedSpeed)).toBeCloseTo(
      dropPx * BOOST_REBOUND_HEIGHT_RATIO,
      3,
    );
  });

  it("通常チャージは落下高さの NORMAL_REBOUND_HEIGHT_RATIO 倍まで減衰する", () => {
    const dropPx = 25 * REPORT_PX_PER_M;
    const impactSpeed = fallSpeedAtHeightPx(dropPx);
    const normalSpeed = computeLaunchSpeedPxPerSec({
      boosted: false,
      chargeLevel: 1,
      impactSpeedPxPerSec: impactSpeed,
    });
    expect(apexFromSpeedPx(normalSpeed)).toBeCloseTo(
      dropPx * NORMAL_REBOUND_HEIGHT_RATIO,
      3,
    );
  });
});
