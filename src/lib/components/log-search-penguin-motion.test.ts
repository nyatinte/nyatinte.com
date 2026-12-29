import { describe, expect, it } from "vitest";
import {
  buildEyePath,
  createPenguinMotion,
  sampleStaticPose,
} from "./log-search-penguin-motion";

describe("createPenguinMotion", () => {
  it("keeps idle breathing and swaying area-preserving and bounded", () => {
    const motion = createPenguinMotion("idle", "natural");
    let minScaleX = Infinity;
    let maxScaleX = -Infinity;
    let minRotate = Infinity;
    let maxRotate = -Infinity;
    for (let i = 0; i <= 72; i += 1) {
      const pose = motion.sample(i * 0.1);
      expect(Math.abs(pose.scaleX * pose.scaleY - 1)).toBeLessThan(1e-6);
      expect(Math.abs(pose.bodyRotate)).toBeLessThan(2);
      minScaleX = Math.min(minScaleX, pose.scaleX);
      maxScaleX = Math.max(maxScaleX, pose.scaleX);
      minRotate = Math.min(minRotate, pose.bodyRotate);
      maxRotate = Math.max(maxRotate, pose.bodyRotate);
    }
    expect(maxScaleX - minScaleX).toBeGreaterThan(0.01);
    expect(maxRotate - minRotate).toBeGreaterThan(1.5);
  });

  it("tilts the body and sweeps gaze upward in think mode", () => {
    const motion = createPenguinMotion("think", "natural");
    let minGazeX = Infinity;
    let maxGazeX = -Infinity;
    let minGazeY = Infinity;
    for (let i = 0; i <= 52; i += 1) {
      const pose = motion.sample(i * 0.1);
      minGazeX = Math.min(minGazeX, pose.gazeX);
      maxGazeX = Math.max(maxGazeX, pose.gazeX);
      minGazeY = Math.min(minGazeY, pose.gazeY);
    }
    expect(minGazeY).toBeLessThan(-2);
    expect(minGazeX).toBeLessThan(-2);
    expect(maxGazeX).toBeGreaterThan(2);
  });

  it("produces slanted eye geometry and downward gaze for concern", () => {
    const motion = createPenguinMotion("idle", "natural");
    const naturalPose = motion.sample(0);
    motion.setExpression("concern", 0);
    const concernPose = motion.sample(0.4);
    expect(concernPose.leftEye.concern).toBeCloseTo(1, 5);
    expect(concernPose.rightEye.concern).toBeCloseTo(1, 5);
    expect(concernPose.gazeY).toBeGreaterThan(naturalPose.gazeY + 1.5);
    const leftNatural = buildEyePath(naturalPose.leftEye, -1);
    const leftConcern = buildEyePath(concernPose.leftEye, -1);
    const rightConcern = buildEyePath(concernPose.rightEye, 1);
    expect(leftConcern.d).not.toBe(leftNatural.d);
    expect(leftConcern.d).not.toBe(rightConcern.d);
  });

  it("keeps pose continuous when switching back during a mode blend", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.setMode("think", 1);
    const before = motion.sample(1.1);
    motion.setMode("idle", 1.1);
    const after = motion.sample(1.1);
    expect(after).toEqual(before);
  });

  it("keeps the right eye continuous while concern fades into a wink", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.setExpression("concern", 0);
    motion.sample(0.5);
    motion.setExpression("natural", 0.5);
    motion.triggerWink(0.5);
    let previous: Array<number> | null = null;
    for (let i = 0; i <= 15; i += 1) {
      const pose = motion.sample(0.5 + i * 0.016);
      const path = buildEyePath(pose.rightEye, 1);
      const values = [
        ...(path.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number),
        path.strokeWidth,
      ];
      if (previous !== null) {
        const prev = previous;
        const jump = Math.max(
          ...values.map((value, index) => Math.abs(value - prev[index])),
        );
        expect(jump).toBeLessThan(2);
      }
      previous = values;
    }
  });

  it("winks only the right eye and returns to normal afterwards", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.triggerWink(1);
    const peak = motion.sample(1.18);
    expect(peak.rightEye.wink).toBeGreaterThan(0.8);
    expect(peak.leftEye.open).toBe(1);
    expect(peak.leftEye.wink).toBe(0);
    const winkPath = buildEyePath(peak.rightEye, 1);
    expect(winkPath.strokeWidth).toBeLessThan(4);
    const settled = motion.sample(1.6);
    expect(settled.rightEye.wink).toBe(0);
  });

  it("squishes wide, rebounds tall, stays area-preserving, and settles", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.triggerSquish(1);
    const press = motion.sample(1.11);
    const rebound = motion.sample(1.3);
    const settled = motion.sample(1.6);
    const baseline = motion.sample(0.6);
    expect(press.scaleX).toBeGreaterThan(1.2);
    expect(press.scaleY).toBeLessThan(0.85);
    expect(rebound.scaleY).toBeGreaterThan(1.08);
    expect(Math.abs(press.scaleX * press.scaleY - 1)).toBeLessThan(1e-6);
    expect(Math.abs(rebound.scaleX * rebound.scaleY - 1)).toBeLessThan(1e-6);
    expect(settled.scaleX).toBeLessThan(1.05);
    expect(settled.scaleX).toBeGreaterThan(0.95);
    expect(baseline.scaleX).toBeLessThan(1.05);
  });

  it("returns neutral unscaled pose for sampleStatic", () => {
    const natural = sampleStaticPose("natural");
    const concern = sampleStaticPose("concern");
    expect(natural.scaleX).toBe(1);
    expect(natural.scaleY).toBe(1);
    expect(natural.bodyRotate).toBe(0);
    expect(natural.leftEye.concern).toBe(0);
    expect(concern.scaleX).toBe(1);
    expect(concern.scaleY).toBe(1);
    expect(concern.leftEye.concern).toBe(1);
    expect(concern.rightEye.concern).toBe(1);
  });
});
