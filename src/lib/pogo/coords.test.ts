import { describe, expect, it } from "vite-plus/test";
import {
  alignmentDegrees,
  isInsideBox,
  isOutsideKillBounds,
  lerpPose,
  physicsAngleToStage,
  physicsPointToStage,
  physicsVelocityToStage,
  stageAngleToPhysics,
  stagePointToPhysics,
  stageVelocityToPhysics,
} from "./coords";

describe("ピクセルとメートルの変換", () => {
  it("ステージと物理空間で Y 軸の向きを反転する", () => {
    expect(stagePointToPhysics({ x: 220, y: 860 })).toEqual({
      x: 2.2,
      y: -8.6,
    });
    const roundTrip = physicsPointToStage({ x: 2.2, y: -8.6 });
    expect(roundTrip.x).toBeCloseTo(220, 9);
    expect(roundTrip.y).toBeCloseTo(860, 9);
    const velocity = physicsVelocityToStage(
      stageVelocityToPhysics({ x: -200, y: 400 }),
    );
    expect(velocity.x).toBeCloseTo(-200, 9);
    expect(velocity.y).toBeCloseTo(400, 9);
  });

  it("画面と物理空間で回転の符号を反転する", () => {
    expect(physicsAngleToStage(stageAngleToPhysics(0.4))).toBeCloseTo(0.4, 12);
    expect(stageAngleToPhysics(0.4)).toBeCloseTo(-0.4, 12);
  });
});

describe("ポゴの向き", () => {
  it("地面の法線に対する先端の一致度を測る", () => {
    const up = { x: 0, y: 1 };
    expect(alignmentDegrees(0, up)).toBeCloseTo(0, 9);
    expect(alignmentDegrees(Math.PI / 4, up)).toBeCloseTo(45, 6);
    expect(alignmentDegrees(-Math.PI / 4, up)).toBeCloseTo(45, 6);
    expect(alignmentDegrees(0, { x: 1, y: 0 })).toBeCloseTo(90, 6);
  });
});

describe("ステージの境界", () => {
  const box = { minX: 80, maxX: 1760, minY: 80, maxY: 980 };

  it("境界を含む箱の内側の点だけを真とする", () => {
    expect(isInsideBox({ x: 80, y: 980 }, box)).toBe(true);
    expect(isInsideBox({ x: 79, y: 500 }, box)).toBe(false);
  });

  it("余白を超えた点だけをキル対象にする", () => {
    expect(isOutsideKillBounds({ x: 500, y: 1060 }, box, 80)).toBe(false);
    expect(isOutsideKillBounds({ x: 500, y: 1061 }, box, 80)).toBe(true);
    expect(isOutsideKillBounds({ x: 1, y: 500 }, box, 80)).toBe(false);
    expect(isOutsideKillBounds({ x: -1, y: 500 }, box, 80)).toBe(true);
  });
});

describe("姿勢の補間", () => {
  it("位置と短い角度経路を補間する", () => {
    const pose = lerpPose(
      { angleRad: (170 * Math.PI) / 180, x: 0, y: 0 },
      { angleRad: (-170 * Math.PI) / 180, x: 10, y: 20 },
      0.5,
    );
    expect(pose.x).toBe(5);
    expect(pose.y).toBe(10);
    expect(Math.abs(pose.angleRad)).toBeCloseTo(Math.PI, 6);
  });
});
