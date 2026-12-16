import { describe, expect, it } from "vite-plus/test";
import {
  BONK_MIN_RECOIL_M_PER_SEC,
  BONK_NORMAL_RESTITUTION,
  BONK_SPIN_BODY_DEG_PER_SEC,
  BONK_SPIN_HEAD_DEG_PER_SEC,
  BONK_SPIN_STICK_DEG_PER_SEC,
  BONK_TANGENT_KEEP,
  CHARGED_STEEP_ALIGN_PENALTY_DEG,
  CHARGED_STEEP_SLOPE_DEG,
  REPORT_PX_PER_M,
  TIP_ALIGN_MAX_ANGLE_DEG,
} from "./constants";
import { classifyLanding, resolveLanding, type LandingInput } from "./landing";
import { mergeTune } from "./tune";

const FLOOR_NORMAL = { x: 0, y: -1 };
const RECOIL_PX_PER_SEC = BONK_MIN_RECOIL_M_PER_SEC * REPORT_PX_PER_M;
const ZERO_OFFSET = { x: 0, y: 0 };

function baseInput(overrides: Partial<LandingInput> = {}): LandingInput {
  return {
    alignmentAngleDeg: 10,
    angularVelocityDegPerSec: 0,
    charged: false,
    contactOffset: ZERO_OFFSET,
    contactPart: "stick" as const,
    normal: FLOOR_NORMAL,
    velocity: { x: 0, y: 0 },
    ...overrides,
  };
}

describe("R7 ボンク 着地分類", () => {
  it("R7 ボンク 頭と胴体の接触は角度によらずボンクにする", () => {
    expect(classifyLanding("head", 0)).toBe("ouch");
    expect(classifyLanding("head", 15)).toBe("ouch");
    expect(classifyLanding("body", 0)).toBe("ouch");
    expect(classifyLanding("body", 15)).toBe("ouch");
  });

  it("R7 ボンク 先端が50度以内ならクリーン着地にする", () => {
    expect(classifyLanding("stick", 0)).toBe("clean");
    expect(classifyLanding("stick", TIP_ALIGN_MAX_ANGLE_DEG)).toBe("clean");
    expect(classifyLanding("stick", -TIP_ALIGN_MAX_ANGLE_DEG)).toBe("clean");
  });

  it("R7 ボンク 先端が50度を超えたら浅すぎる接地でボンクにする", () => {
    expect(classifyLanding("stick", TIP_ALIGN_MAX_ANGLE_DEG + 0.1)).toBe(
      "glancing",
    );
    expect(classifyLanding("stick", -TIP_ALIGN_MAX_ANGLE_DEG - 10)).toBe(
      "glancing",
    );
  });
});

describe("R7 ボンク resolveLanding", () => {
  it("R7 ボンク クリーンな先端着地は速度と回転をそのまま接地サイクルへ渡す", () => {
    const velocity = { x: 30, y: 120 };
    const result = resolveLanding(
      baseInput({ angularVelocityDegPerSec: 240, velocity }),
    );

    expect(result.outcome).toBe("clean");
    expect(result.startBounceCycle).toBe(true);
    expect(result.cancelBoost).toBe(false);
    expect(result.velocity).toEqual(velocity);
    expect(result.angularVelocityDegPerSec).toBe(240);
  });

  it("R7 ボンク 斜めボンクは法線0.5倍と接線0.35倍へ分解する", () => {
    const result = resolveLanding(
      baseInput({
        alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG + 10,
        velocity: { x: 100, y: 200 },
      }),
    );

    expect(result.outcome).toBe("glancing");
    expect(result.velocity.x).toBeCloseTo(100 * BONK_TANGENT_KEEP, 9);
    expect(result.velocity.y).toBeCloseTo(-200 * BONK_NORMAL_RESTITUTION, 9);
  });

  it("R7 ボンク 低速ボンクでも最小リコイル2m/sで外向きに跳ね返る", () => {
    const result = resolveLanding(
      baseInput({
        alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG + 10,
        velocity: { x: 10, y: 20 },
      }),
    );

    expect(result.velocity.x).toBeCloseTo(10 * BONK_TANGENT_KEEP, 9);
    expect(result.velocity.y).toBeCloseTo(-RECOIL_PX_PER_SEC, 9);
  });

  it("R7 ボンク 部位別の回転衝撃は接触点と法線の外積符号に従う", () => {
    const clockwise = resolveLanding(
      baseInput({
        contactOffset: { x: 10, y: 0 },
        contactPart: "head",
        alignmentAngleDeg: 90,
      }),
    );
    const counterClockwise = resolveLanding(
      baseInput({
        contactOffset: { x: -10, y: 0 },
        contactPart: "body",
        alignmentAngleDeg: 90,
      }),
    );
    const stick = resolveLanding(
      baseInput({
        contactOffset: { x: 10, y: 0 },
        contactPart: "stick",
        alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG + 10,
      }),
    );

    expect(clockwise.angularVelocityDegPerSec).toBe(
      -BONK_SPIN_HEAD_DEG_PER_SEC,
    );
    expect(counterClockwise.angularVelocityDegPerSec).toBe(
      BONK_SPIN_BODY_DEG_PER_SEC,
    );
    expect(stick.angularVelocityDegPerSec).toBe(-BONK_SPIN_STICK_DEG_PER_SEC);
  });

  it("R7 ボンク 既存の角速度へ回転衝撃を加算する", () => {
    const result = resolveLanding(
      baseInput({
        angularVelocityDegPerSec: 100,
        contactOffset: { x: -10, y: 0 },
        contactPart: "body",
        alignmentAngleDeg: 90,
      }),
    );

    expect(result.angularVelocityDegPerSec).toBe(
      100 + BONK_SPIN_BODY_DEG_PER_SEC,
    );
  });

  it("R7 ボンク 急斜面ではチャージ時に角度許容が10度厳しくなる", () => {
    const slopeDeg = CHARGED_STEEP_SLOPE_DEG;
    const slopeRad = (slopeDeg * Math.PI) / 180;
    const slopeNormal = {
      x: Math.sin(slopeRad),
      y: -Math.cos(slopeRad),
    };
    const base = baseInput({
      alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG - 5,
      normal: slopeNormal,
      velocity: { x: 0, y: -2 },
    });
    expect(resolveLanding({ ...base, charged: false }).outcome).toBe("clean");
    expect(resolveLanding({ ...base, charged: true }).outcome).toBe("glancing");
    expect(
      resolveLanding({ ...base, alignmentAngleDeg: 30, charged: true }).outcome,
    ).toBe("clean");
    expect(TIP_ALIGN_MAX_ANGLE_DEG - CHARGED_STEEP_ALIGN_PENALTY_DEG).toBe(40);
  });

  it("R7 ボンク 35度未満の斜面ではチャージ時も角度許容が下がらない", () => {
    const slopeDeg = CHARGED_STEEP_SLOPE_DEG - 1;
    const slopeRad = (slopeDeg * Math.PI) / 180;
    const result = resolveLanding(
      baseInput({
        alignmentAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG - 2,
        charged: true,
        normal: { x: Math.sin(slopeRad), y: -Math.cos(slopeRad) },
        velocity: { x: 0, y: -2 },
      }),
    );
    expect(result.outcome).toBe("clean");
  });

  it("R7 ボンク 調整した先端角度上限を使う", () => {
    const tune = mergeTune({ tipAlignMaxAngleDeg: 10 });
    const base = baseInput({ velocity: { x: 0, y: 10 } });
    expect(
      resolveLanding({ ...base, alignmentAngleDeg: 5 }, tune).outcome,
    ).toBe("clean");
    expect(
      resolveLanding({ ...base, alignmentAngleDeg: 20 }, tune).outcome,
    ).toBe("glancing");
  });
});
