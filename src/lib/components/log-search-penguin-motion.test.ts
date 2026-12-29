import { describe, expect, it } from "vitest";
import {
  createPenguinMotion,
  formatBodyTransform,
  formatHatTransform,
} from "./log-search-penguin-motion";

type Matrix = [number, number, number, number, number, number];

function multiplyMatrix(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function parseTransform(transform: string): Matrix {
  let result: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, rawArgs] of transform.matchAll(/(\w+)\(([^)]+)\)/g)) {
    const args = rawArgs
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    let next: Matrix;
    if (name === "translate") {
      next = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
    } else if (name === "rotate") {
      const rad = ((args[0] ?? 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      next = [cos, sin, -sin, cos, 0, 0];
    } else if (name === "scale") {
      next = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0];
    } else {
      throw new Error(`Unsupported transform: ${name}`);
    }
    result = multiplyMatrix(result, next);
  }
  return result;
}

function applyPoint(m: Matrix, x: number, y: number) {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5],
  };
}

function sampleCycle(mode: "idle" | "think") {
  const motion = createPenguinMotion(mode, "natural");
  return Array.from({ length: 61 }, (_, i) => motion.sample(i * 0.1));
}

describe("createPenguinMotion", () => {
  it("keeps idle breathing and swaying area-preserving and bounded", () => {
    const poses = sampleCycle("idle");
    for (const pose of poses) {
      expect(pose.scaleX * pose.scaleY).toBeCloseTo(1, 5);
      expect(Math.abs(pose.bodyRotate)).toBeLessThan(2);
    }
    const scales = poses.map((pose) => pose.scaleX);
    const rotates = poses.map((pose) => pose.bodyRotate);
    expect(Math.max(...scales) - Math.min(...scales)).toBeGreaterThan(0.01);
    expect(Math.max(...rotates) - Math.min(...rotates)).toBeGreaterThan(1.5);
  });

  it("tilts the body and sweeps gaze upward in think mode", () => {
    const poses = sampleCycle("think");
    const gazeXs = poses.map((pose) => pose.gazeX);
    expect(
      Math.max(...poses.map((pose) => Math.abs(pose.bodyRotate))),
    ).toBeGreaterThan(5);
    expect(Math.min(...poses.map((pose) => pose.gazeY))).toBeLessThan(-2);
    expect(Math.min(...gazeXs)).toBeLessThan(-2);
    expect(Math.max(...gazeXs)).toBeGreaterThan(2);
  });

  it("blinks smoothly down and back open", () => {
    const motion = createPenguinMotion("idle", "natural");
    expect(motion.sample(0).open).toBe(1);
    expect(motion.sample(1.8).open).toBeLessThan(0.1);
    expect(motion.sample(2.1).open).toBe(1);
  });

  it("raises concern and lowers gaze for empty expression", () => {
    const motion = createPenguinMotion("idle", "natural");
    const naturalPose = motion.sample(0);
    motion.setExpression("concern", 0);
    const concernPose = motion.sample(0.4);
    expect(concernPose.concern).toBeCloseTo(1, 5);
    expect(concernPose.gazeY).toBeGreaterThan(naturalPose.gazeY + 1.5);
  });

  it("keeps pose continuous when switching back during a mode blend", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.setMode("think", 1);
    const before = motion.sample(1.1);
    motion.setMode("idle", 1.1);
    expect(motion.sample(1.1)).toEqual(before);
  });

  it("delays wink until concern fades out and suppresses blink while winking", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.setExpression("concern", 0);
    motion.sample(0.5);
    motion.setExpression("natural", 0.5);
    motion.triggerWink(0.5);
    expect(motion.sample(0.6).wink).toBe(0);
    expect(motion.sample(0.95).wink).toBeGreaterThan(0.8);
    expect(motion.sample(1.4).wink).toBe(0);

    motion.triggerWink(1.6);
    const peak = motion.sample(1.8);
    expect(peak.wink).toBeGreaterThan(0.8);
    expect(peak.open).toBe(1);
    expect(motion.sample(2.2).wink).toBe(0);
  });

  it("squishes wide, rebounds tall, stays area-preserving, and settles", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.triggerSquish(1);
    const press = motion.sample(1.11);
    const rebound = motion.sample(1.3);
    const settled = motion.sample(1.6);
    expect(press.scaleX).toBeGreaterThan(1.2);
    expect(press.scaleY).toBeLessThan(0.85);
    expect(rebound.scaleY).toBeGreaterThan(1.08);
    expect(press.scaleX * press.scaleY).toBeCloseTo(1, 5);
    expect(rebound.scaleX * rebound.scaleY).toBeCloseTo(1, 5);
    expect(settled.scaleX).toBeCloseTo(1, 1);
  });

  it("keeps static pose neutral and reflects concern", () => {
    const motion = createPenguinMotion("idle", "natural");
    const natural = motion.sampleStatic();
    motion.setExpression("concern", 0);
    const concern = motion.sampleStatic();
    expect(natural.scaleX).toBe(1);
    expect(natural.scaleY).toBe(1);
    expect(natural.bodyRotate).toBe(0);
    expect(natural.concern).toBe(0);
    expect(natural.open).toBe(1);
    expect(concern.concern).toBe(1);
    expect(concern.gazeY).toBeGreaterThan(natural.gazeY);
  });

  it("keeps the hat anchored to the body and damps its scaling to 25%", () => {
    const motion = createPenguinMotion("think", "natural");
    motion.triggerSquish(1.8);
    const neutralHat = parseTransform(
      formatHatTransform(motion.sampleStatic()),
    );
    const neutralAngle =
      Math.atan2(neutralHat[1], neutralHat[0]) * (180 / Math.PI);

    for (const time of [1.8, 1.91, 2.1]) {
      const pose = motion.sample(time);
      const body = parseTransform(formatBodyTransform(pose));
      const hat = parseTransform(formatHatTransform(pose));

      const bodyAnchor = applyPoint(body, 60, 47);
      const hatAnchor = applyPoint(hat, 60, 47);
      expect(hatAnchor.x).toBeCloseTo(bodyAnchor.x, 1);
      expect(hatAnchor.y).toBeCloseTo(bodyAnchor.y, 1);

      const bodyAngle = Math.atan2(body[1], body[0]) * (180 / Math.PI);
      const hatAngle = Math.atan2(hat[1], hat[0]) * (180 / Math.PI);
      expect(hatAngle - neutralAngle).toBeCloseTo(bodyAngle, 2);

      const bodyScaleX = Math.hypot(body[0], body[1]);
      const bodyScaleY = Math.hypot(body[2], body[3]);
      const hatScaleX = Math.hypot(hat[0], hat[1]);
      const hatScaleY = Math.hypot(hat[2], hat[3]);
      expect(hatScaleX - 1).toBeCloseTo((bodyScaleX - 1) * 0.25, 2);
      expect(hatScaleY - 1).toBeCloseTo((bodyScaleY - 1) * 0.25, 2);
    }
  });
});
