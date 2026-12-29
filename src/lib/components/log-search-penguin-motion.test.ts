import { describe, expect, it } from "vitest";
import {
  createPenguinMotion,
  formatFaceTransform,
  sampleStaticPose,
} from "./log-search-penguin-motion";

describe("createPenguinMotion", () => {
  it("keeps idle breathing and swaying area-preserving and bounded", () => {
    const motion = createPenguinMotion("idle", "natural");
    let minScaleX = Infinity;
    let maxScaleX = -Infinity;
    let minRotate = Infinity;
    let maxRotate = -Infinity;
    for (let i = 0; i <= 60; i += 1) {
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
    for (let i = 0; i <= 60; i += 1) {
      const pose = motion.sample(i * 0.1);
      minGazeX = Math.min(minGazeX, pose.gazeX);
      maxGazeX = Math.max(maxGazeX, pose.gazeX);
      minGazeY = Math.min(minGazeY, pose.gazeY);
    }
    expect(minGazeY).toBeLessThan(-2);
    expect(minGazeX).toBeLessThan(-2);
    expect(maxGazeX).toBeGreaterThan(2);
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
    const after = motion.sample(1.1);
    expect(after).toEqual(before);
  });

  it("delays wink until concern fades out", () => {
    const motion = createPenguinMotion("idle", "natural");
    motion.setExpression("concern", 0);
    motion.sample(0.5);
    motion.setExpression("natural", 0.5);
    motion.triggerWink(0.5);
    expect(motion.sample(0.6).wink).toBe(0);
    expect(motion.sample(0.95).wink).toBeGreaterThan(0.8);
    expect(motion.sample(1.4).wink).toBe(0);
  });

  it("winks while suppressing blink and returns to normal", () => {
    const motion = createPenguinMotion("idle", "natural");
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
    expect(Math.abs(press.scaleX * press.scaleY - 1)).toBeLessThan(1e-6);
    expect(Math.abs(rebound.scaleX * rebound.scaleY - 1)).toBeLessThan(1e-6);
    expect(settled.scaleX).toBeGreaterThan(0.95);
    expect(settled.scaleX).toBeLessThan(1.05);
  });

  it("returns neutral 20deg rotated face for sampleStatic", () => {
    const natural = sampleStaticPose("natural");
    const concern = sampleStaticPose("concern");
    expect(natural.scaleX).toBe(1);
    expect(natural.scaleY).toBe(1);
    expect(natural.bodyRotate).toBe(0);
    expect(natural.concern).toBe(0);
    expect(formatFaceTransform(natural)).toBe("translate(64 73.5) rotate(20)");
    expect(concern.concern).toBe(1);
    expect(concern.gazeY).toBeGreaterThan(natural.gazeY);
  });
});
