import { describe, expect, it } from "vite-plus/test";
import {
  BONK_SPIN_DEG_PER_SEC,
  BONK_VX_KEEP,
  BONK_VX_MAX_M_PER_SEC,
  PIXELS_PER_METER,
  REPORT_PX_PER_M,
} from "./constants";
import { classifyLanding, resolveLanding, type LandingInput } from "./landing";

const FLOOR_NORMAL = { x: 0, y: -1 };
const BONK_VX_MAX_PX_PER_SEC = 9 * REPORT_PX_PER_M;
const ZERO_OFFSET = { x: 0, y: 0 };

function baseInput(overrides: Partial<LandingInput> = {}): LandingInput {
  return {
    angularVelocityDegPerSec: 0,
    contactOffset: ZERO_OFFSET,
    contactPart: "stick" as const,
    normal: FLOOR_NORMAL,
    velocity: { x: 0, y: 0 },
    ...overrides,
  };
}

describe("R7 ボンク 着地分類", () => {
  it("R7 ボンク 頭と胴体の接触はボンクにする", () => {
    expect(classifyLanding("head")).toBe("ouch");
    expect(classifyLanding("body")).toBe("ouch");
  });

  it("R7 ボンク 先端接触は角度によらずクリーン着地にする", () => {
    expect(classifyLanding("stick")).toBe("clean");
    expect(resolveLanding(baseInput()).outcome).toBe("clean");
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
    expect(result.velocity).toEqual(velocity);
    expect(result.angularVelocityDegPerSec).toBe(240);
  });

  it("R7 ボンク ボンクはvxを半分にしvyを0にする", () => {
    const result = resolveLanding(
      baseInput({
        contactPart: "head",
        velocity: { x: 100, y: -200 },
      }),
    );

    expect(result.outcome).toBe("ouch");
    expect(result.velocity.x).toBeCloseTo(100 * BONK_VX_KEEP, 9);
    expect(result.velocity.y).toBe(0);
  });

  it("R7 ボンク ボンクのvxは上下限でクランプする", () => {
    const fast = resolveLanding(
      baseInput({
        contactPart: "body",
        velocity: { x: BONK_VX_MAX_PX_PER_SEC * 4, y: 200 },
      }),
    );
    const fastNegative = resolveLanding(
      baseInput({
        contactPart: "body",
        velocity: { x: -BONK_VX_MAX_PX_PER_SEC * 4, y: -200 },
      }),
    );

    expect(fast.velocity.x).toBeCloseTo(BONK_VX_MAX_PX_PER_SEC, 9);
    expect(fastNegative.velocity.x).toBeCloseTo(-BONK_VX_MAX_PX_PER_SEC, 9);
    expect(BONK_VX_MAX_M_PER_SEC).toBeCloseTo(
      (9 * REPORT_PX_PER_M) / PIXELS_PER_METER,
      9,
    );
  });

  it("R7 ボンク ボンクの回転は接触外積の符号で640deg/sにする", () => {
    const clockwise = resolveLanding(
      baseInput({
        contactOffset: { x: 10, y: 0 },
        contactPart: "head",
      }),
    );
    const counterClockwise = resolveLanding(
      baseInput({
        contactOffset: { x: -10, y: 0 },
        contactPart: "body",
      }),
    );

    expect(clockwise.angularVelocityDegPerSec).toBe(-BONK_SPIN_DEG_PER_SEC);
    expect(counterClockwise.angularVelocityDegPerSec).toBe(
      BONK_SPIN_DEG_PER_SEC,
    );
  });

  it("R7 ボンク ボンクの回転は既存の角速度を置き換える", () => {
    const result = resolveLanding(
      baseInput({
        angularVelocityDegPerSec: 100,
        contactOffset: { x: -10, y: 0 },
        contactPart: "body",
      }),
    );

    expect(result.angularVelocityDegPerSec).toBe(BONK_SPIN_DEG_PER_SEC);
  });

  it("R7 ボンク 接触外積が0なら現在の角速度と逆符号、角速度0なら正方向の回転にする", () => {
    const fromPositive = resolveLanding(
      baseInput({
        angularVelocityDegPerSec: 200,
        contactOffset: ZERO_OFFSET,
        contactPart: "body",
      }),
    );
    const fromNegative = resolveLanding(
      baseInput({
        angularVelocityDegPerSec: -200,
        contactOffset: ZERO_OFFSET,
        contactPart: "body",
      }),
    );
    const fromZero = resolveLanding(
      baseInput({
        angularVelocityDegPerSec: 0,
        contactOffset: ZERO_OFFSET,
        contactPart: "body",
      }),
    );

    expect(fromPositive.angularVelocityDegPerSec).toBe(-BONK_SPIN_DEG_PER_SEC);
    expect(fromNegative.angularVelocityDegPerSec).toBe(BONK_SPIN_DEG_PER_SEC);
    expect(fromZero.angularVelocityDegPerSec).toBe(BONK_SPIN_DEG_PER_SEC);
  });
});
