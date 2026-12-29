import { describe, expect, it } from "vitest";
import {
  createPenguinMotion,
  formatFaceTransform,
  formatHatTransform,
  sampleStaticPose,
} from "./log-search-penguin-motion";

function parseTransform(value: string) {
  const match =
    /^translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\) scale\(([-\d.]+) ([-\d.]+)\)/.exec(
      value,
    );
  if (!match) {
    throw new Error(`Unexpected transform: ${value}`);
  }
  return {
    rotate: Number(match[3]),
    scaleX: Number(match[4]),
    scaleY: Number(match[5]),
    x: Number(match[1]),
    y: Number(match[2]),
  };
}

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

  it("returns oblique face and left-tilted hat for sampleStatic", () => {
    const natural = sampleStaticPose("natural");
    const concern = sampleStaticPose("concern");
    expect(natural.scaleX).toBe(1);
    expect(natural.scaleY).toBe(1);
    expect(natural.bodyRotate).toBe(0);
    expect(natural.concern).toBe(0);
    expect(formatFaceTransform(natural)).toBe("translate(62.4 77) rotate(0)");
    expect(formatHatTransform(natural)).toBe(
      "translate(60 47) rotate(-7) scale(1 1) translate(-60 -47)",
    );
    expect(concern.concern).toBe(1);
    expect(concern.gazeY).toBeGreaterThan(natural.gazeY);
  });

  it("moves hat with body top, damps hat scale, and keeps orientation during squish and rebound", () => {
    const motion = createPenguinMotion("idle", "natural");
    const rest = parseTransform(
      formatHatTransform(sampleStaticPose("natural")),
    );
    motion.triggerSquish(1);
    const pressPose = motion.sample(1.11);
    const reboundPose = motion.sample(1.3);
    const press = parseTransform(formatHatTransform(pressPose));
    const rebound = parseTransform(formatHatTransform(reboundPose));

    expect(press.y).toBeGreaterThan(rest.y + 8);
    expect(rebound.y).toBeLessThan(rest.y - 4);
    expect(press.rotate).toBeCloseTo(rest.rotate + pressPose.bodyRotate, 3);
    expect(rebound.rotate).toBeCloseTo(rest.rotate + reboundPose.bodyRotate, 3);
    expect(press.rotate).toBeLessThan(-4);
    expect(rebound.rotate).toBeLessThan(-4);
    const pressFaceX = Number(
      /^translate\(([-\d.]+) /.exec(formatFaceTransform(pressPose))?.[1],
    );
    const reboundFaceX = Number(
      /^translate\(([-\d.]+) /.exec(formatFaceTransform(reboundPose))?.[1],
    );
    expect(pressFaceX).toBeGreaterThan(60);
    expect(reboundFaceX).toBeGreaterThan(60);

    for (const [body, hat] of [
      [pressPose, press],
      [reboundPose, rebound],
    ] as const) {
      const ratioX = Math.abs(hat.scaleX - 1) / Math.abs(body.scaleX - 1);
      const ratioY = Math.abs(hat.scaleY - 1) / Math.abs(body.scaleY - 1);
      expect(ratioX).toBeGreaterThanOrEqual(0.2);
      expect(ratioX).toBeLessThanOrEqual(0.3);
      expect(ratioY).toBeGreaterThanOrEqual(0.2);
      expect(ratioY).toBeLessThanOrEqual(0.3);
    }
  });
});
