import { describe, expect, it } from "vite-plus/test";
import {
  CHARGED_STEEP_ALIGN_PENALTY_DEG,
  CHARGED_STEEP_SLOPE_DEG,
  OUCH_RECOIL_SPEED_M_PER_SEC,
  OUCH_TUMBLE_ANGULAR_IMPULSE_DEG_PER_SEC,
  PIXELS_PER_METER,
  REPORT_PX_PER_M,
  TIP_ALIGN_MAX_ANGLE_DEG,
} from "./constants";
import { classifyLanding, resolveLanding } from "./landing";
import { mergeTune } from "./tune";

const UP_NORMAL = { x: 0, y: 1 };
const TEST_NORMAL = { x: 0, y: -1 };
const RECOIL_RAPIER_M_PER_SEC =
  (OUCH_RECOIL_SPEED_M_PER_SEC * REPORT_PX_PER_M) / PIXELS_PER_METER;

describe("R7 ボンク 着地分類", () => {
  it("R7 ボンク 体の接触は角度によらずボンクにする", () => {
    expect(classifyLanding("body", 0)).toBe("ouch");
    expect(classifyLanding("body", 15)).toBe("ouch");
  });

  it("R7 ボンク 先端が50度以内ならクリーン着地にする", () => {
    expect(classifyLanding("tip", 0)).toBe("clean");
    expect(classifyLanding("tip", TIP_ALIGN_MAX_ANGLE_DEG)).toBe("clean");
    expect(classifyLanding("tip", -TIP_ALIGN_MAX_ANGLE_DEG)).toBe("clean");
  });

  it("R7 ボンク 先端が50度を超えたら浅すぎる接地でボンクにする", () => {
    expect(classifyLanding("tip", TIP_ALIGN_MAX_ANGLE_DEG + 0.1)).toBe(
      "glancing",
    );
    expect(classifyLanding("tip", -TIP_ALIGN_MAX_ANGLE_DEG - 10)).toBe(
      "glancing",
    );
  });
});

describe("R7 ボンク resolveLanding", () => {
  it("R7 ボンク クリーンな先端着地は接地サイクルを始める", () => {
    const velocity = { x: 3, y: 12 };
    const result = resolveLanding({
      alignmentAngleDeg: 10,
      angularVelocityDegPerSec: 240,
      charged: false,
      contactPart: "tip",
      normal: TEST_NORMAL,
      rotationInput: 1,
      velocity,
    });

    expect(result.outcome).toBe("clean");
    expect(result.startBounceCycle).toBe(true);
    expect(result.cancelBoost).toBe(false);
    expect(result.velocity).toEqual(velocity);
    expect(result.angularVelocityDegPerSec).toBe(240);
  });

  it("R7 ボンク 体ヒットは速度と接線成分を0にし法線方向のリコイルだけ残す", () => {
    const result = resolveLanding({
      alignmentAngleDeg: 90,
      angularVelocityDegPerSec: 100,
      charged: true,
      contactPart: "body",
      normal: UP_NORMAL,
      rotationInput: 0,
      velocity: { x: 10, y: 20 },
    });

    expect(result.outcome).toBe("ouch");
    expect(result.startBounceCycle).toBe(false);
    expect(result.cancelBoost).toBe(true);
    expect(result.velocity.x).toBeCloseTo(0, 9);
    expect(result.velocity.y).toBeCloseTo(RECOIL_RAPIER_M_PER_SEC, 9);
    expect(Math.hypot(result.velocity.x, result.velocity.y)).toBeCloseTo(
      RECOIL_RAPIER_M_PER_SEC,
      9,
    );
    expect(RECOIL_RAPIER_M_PER_SEC).toBeCloseTo(0.36, 9);
  });

  it("R7 ボンク 浅すぎる先端着地も速度を0にしてリコイルだけ残す", () => {
    const result = resolveLanding({
      alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG + 10,
      angularVelocityDegPerSec: 100,
      charged: false,
      contactPart: "tip",
      normal: UP_NORMAL,
      rotationInput: 0,
      velocity: { x: 10, y: 20 },
    });

    expect(result.outcome).toBe("glancing");
    expect(result.cancelBoost).toBe(true);
    expect(result.velocity.x).toBeCloseTo(0, 9);
    expect(result.velocity.y).toBeCloseTo(RECOIL_RAPIER_M_PER_SEC, 9);
  });

  it("R7 ボンク 急斜面ではチャージ時に角度許容が10度厳しくなる", () => {
    const slopeDeg = CHARGED_STEEP_SLOPE_DEG;
    const slopeRad = (slopeDeg * Math.PI) / 180;
    const slopeNormal = {
      x: Math.sin(slopeRad),
      y: Math.cos(slopeRad),
    };
    const base = {
      alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG - 5,
      angularVelocityDegPerSec: 0,
      contactPart: "tip" as const,
      normal: slopeNormal,
      rotationInput: 0,
      velocity: { x: 0, y: 2 },
    };
    expect(resolveLanding({ ...base, charged: false }).outcome).toBe("clean");
    expect(resolveLanding({ ...base, charged: true }).outcome).toBe("glancing");
    expect(
      resolveLanding({ ...base, alignmentAngleDeg: 30, charged: true }).outcome,
    ).toBe("clean");
    expect(
      TIP_ALIGN_MAX_ANGLE_DEG - CHARGED_STEEP_ALIGN_PENALTY_DEG,
    ).toBe(40);
  });

  it("R7 ボンク 35度未満の斜面ではチャージ時も角度許容が下がらない", () => {
    const slopeDeg = CHARGED_STEEP_SLOPE_DEG - 1;
    const slopeRad = (slopeDeg * Math.PI) / 180;
    const result = resolveLanding({
      alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG - 2,
      angularVelocityDegPerSec: 0,
      charged: true,
      contactPart: "tip",
      normal: { x: Math.sin(slopeRad), y: Math.cos(slopeRad) },
      rotationInput: 0,
      velocity: { x: 0, y: 2 },
    });
    expect(result.outcome).toBe("clean");
  });

  it("R7 ボンク 体ヒットは回転方向へ転倒させる", () => {
    const base = {
      alignmentAngleDeg: 90,
      angularVelocityDegPerSec: 0,
      charged: false,
      contactPart: "body" as const,
      normal: TEST_NORMAL,
      velocity: { x: 10, y: 20 },
    };
    expect(
      resolveLanding({ ...base, rotationInput: -1 }).angularVelocityDegPerSec,
    ).toBe(-OUCH_TUMBLE_ANGULAR_IMPULSE_DEG_PER_SEC);
    expect(
      resolveLanding({ ...base, rotationInput: 1 }).angularVelocityDegPerSec,
    ).toBe(OUCH_TUMBLE_ANGULAR_IMPULSE_DEG_PER_SEC);
  });

  it("R7 ボンク 調整した先端角度上限を使う", () => {
    const tune = mergeTune({ tipAlignMaxAngleDeg: 10 });
    const base = {
      angularVelocityDegPerSec: 0,
      charged: false,
      contactPart: "tip" as const,
      normal: TEST_NORMAL,
      rotationInput: 0,
      velocity: { x: 0, y: 10 },
    };
    expect(
      resolveLanding({ ...base, alignmentAngleDeg: 5 }, tune).outcome,
    ).toBe("clean");
    expect(
      resolveLanding({ ...base, alignmentAngleDeg: 20 }, tune).outcome,
    ).toBe("glancing");
  });
});
