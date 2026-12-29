import { describe, expect, it } from "vitest";
import { createPenguinMotion } from "./log-search-penguin-motion";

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
});
