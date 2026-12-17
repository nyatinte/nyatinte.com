import { describe, expect, it } from "vite-plus/test";
import {
  BONK_BOUNCE_RESTITUTION,
  BONK_MIN_NORMAL_SPEED,
  BONK_SPIN_DEG_PER_SEC,
  GRAVITY_M_PER_SEC2,
  PIXELS_PER_METER,
} from "./constants";
import { classifyLanding, resolveLanding, type LandingInput } from "./landing";

const FLOOR_NORMAL = { x: 0, y: -1 };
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

  it("R7 ボンク ボンクは法線成分を反発係数0.85で反射し接線成分を落とす", () => {
    const result = resolveLanding(
      baseInput({
        contactPart: "head",
        velocity: { x: 100, y: 700 },
      }),
    );

    expect(result.outcome).toBe("ouch");
    expect(result.velocity.x).toBeCloseTo(0, 9);
    expect(result.velocity.y).toBeCloseTo(-700 * BONK_BOUNCE_RESTITUTION, 9);
    expect(BONK_BOUNCE_RESTITUTION).toBe(0.85);
  });

  it("R7 ボンク 壁面では法線方向へ高速でもクランプせず反射し接線成分を落とす", () => {
    const result = resolveLanding(
      baseInput({
        contactPart: "body",
        normal: { x: -1, y: 0 },
        velocity: { x: 2000, y: 50 },
      }),
    );

    expect(result.velocity.x).toBeCloseTo(-2000 * BONK_BOUNCE_RESTITUTION, 9);
    expect(result.velocity.y).toBeCloseTo(0, 9);
  });

  it("R7 ボンク 反射後の法線方向速度はsqrt(2*g*0.4)以上にし接線成分を残さない", () => {
    const result = resolveLanding(
      baseInput({
        contactPart: "body",
        velocity: { x: 100, y: 10 },
      }),
    );
    const expectedMinPx =
      Math.sqrt(2 * GRAVITY_M_PER_SEC2 * 0.4) * PIXELS_PER_METER;

    expect(result.velocity.x).toBeCloseTo(0, 9);
    expect(result.velocity.y).toBeCloseTo(-expectedMinPx, 9);
    expect(BONK_MIN_NORMAL_SPEED * PIXELS_PER_METER).toBeCloseTo(
      expectedMinPx,
      9,
    );
  });

  it("R7 ボンク ボンクの回転は接触外積の符号で240deg/sにする", () => {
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
    expect(BONK_SPIN_DEG_PER_SEC).toBe(240);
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
