import { describe, expect, it } from "vite-plus/test";
import {
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
  ROTATION_RAMP_SEC,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
} from "./constants";
import { lerpAngleShortArc, lerpPose } from "./coords";
import { stepAngularVelocity, type RotationModel } from "./rotation";

const MODEL: RotationModel = {
  accelDegPerSec2: ROTATION_ACCEL_DEG_PER_SEC2,
  maxDegPerSec: ROTATION_MAX_DEG_PER_SEC,
  releaseDecelDegPerSec2: ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
};

const DEG_TO_RAD = Math.PI / 180;

describe("stepAngularVelocity", () => {
  it("accelerates from rest to the maximum over the rotation ramp and clamps there", () => {
    let degPerSec = 0;
    const dtSec = 0.01;
    const rampSteps = Math.ceil(ROTATION_RAMP_SEC / dtSec);
    for (let i = 0; i < rampSteps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(ROTATION_MAX_DEG_PER_SEC, 6);

    for (let i = 0; i < 10; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 1, dtSec, MODEL);
    }
    expect(degPerSec).toBe(ROTATION_MAX_DEG_PER_SEC);
  });

  it("decays to rest after release without overshoot", () => {
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    const dtSec = 0.01;
    const releaseSteps = Math.ceil(
      ROTATION_MAX_DEG_PER_SEC / (ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * dtSec),
    );
    for (let i = 0; i < releaseSteps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 0, dtSec, MODEL);
    }
    expect(degPerSec).toBe(0);

    degPerSec = stepAngularVelocity(0, 0, 0.1, MODEL);
    expect(degPerSec).toBe(0);
  });

  it("reverses through zero on opposite input", () => {
    const dtSec = ROTATION_RAMP_SEC / 2;
    let degPerSec = ROTATION_MAX_DEG_PER_SEC;
    for (let i = 0; i < 2; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, -1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(0, 6);

    for (let i = 0; i < 2; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, -1, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(-ROTATION_MAX_DEG_PER_SEC, 6);
  });

  it("maps analog input to a proportional target speed", () => {
    let degPerSec = 0;
    const dtSec = 0.01;
    const steps = Math.ceil(ROTATION_RAMP_SEC / dtSec) + 10;
    for (let i = 0; i < steps; i += 1) {
      degPerSec = stepAngularVelocity(degPerSec, 0.5, dtSec, MODEL);
    }
    expect(degPerSec).toBeCloseTo(ROTATION_MAX_DEG_PER_SEC / 2, 6);
  });

  it("eases a spin that is faster than the maximum back toward the target", () => {
    const fast = ROTATION_MAX_DEG_PER_SEC * 2;
    const eased = stepAngularVelocity(fast, 0, 0.01, MODEL);
    expect(eased).toBeGreaterThan(ROTATION_MAX_DEG_PER_SEC);
    expect(eased).toBe(fast - ROTATION_RELEASE_DECEL_DEG_PER_SEC2 * 0.01);

    const towardMax = stepAngularVelocity(fast, 1, 0.01, MODEL);
    expect(towardMax).toBeLessThan(fast);
    expect(towardMax).toBeGreaterThan(ROTATION_MAX_DEG_PER_SEC);
  });
});

describe("pose interpolation", () => {
  it("takes the short arc across the wrap point", () => {
    const from = 170 * DEG_TO_RAD;
    const to = -170 * DEG_TO_RAD;
    const halfway = lerpAngleShortArc(from, to, 0.5);
    expect(Math.abs(halfway)).toBeCloseTo(Math.PI, 6);
  });

  it("interpolates position and angle between physics states", () => {
    const pose = lerpPose(
      { angleRad: 0, x: 0, y: 0 },
      { angleRad: Math.PI / 2, x: 10, y: 20 },
      0.5,
    );
    expect(pose.x).toBe(5);
    expect(pose.y).toBe(10);
    expect(pose.angleRad).toBeCloseTo(Math.PI / 4, 6);
  });
});
