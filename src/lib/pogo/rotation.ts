import {
  FIXED_STEP_SEC,
  GROUND_ALIGN_MAX_DEG_PER_SEC,
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_DECEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
} from "./constants";

function moveToward(current: number, target: number, maxDelta: number): number {
  if (current < target) {
    return Math.min(target, current + maxDelta);
  }
  if (current > target) {
    return Math.max(target, current - maxDelta);
  }
  return current;
}

export function stepAngularVelocity(
  currentDegPerSec: number,
  inputDir: number,
  dtSec = FIXED_STEP_SEC,
  maxDegPerSec = ROTATION_MAX_DEG_PER_SEC,
  accelDegPerSec2 = ROTATION_ACCEL_DEG_PER_SEC2,
  decelDegPerSec2 = ROTATION_DECEL_DEG_PER_SEC2,
): number {
  const clamped = Math.max(-1, Math.min(1, inputDir));
  const target = clamped * maxDegPerSec;
  const rate = clamped === 0 ? decelDegPerSec2 : accelDegPerSec2;
  return moveToward(currentDegPerSec, target, rate * dtSec);
}

export function alignGroundedAngle(
  currentAngleRad: number,
  normal: { readonly x: number; readonly y: number },
  dtSec = FIXED_STEP_SEC,
  maxDegPerSec = GROUND_ALIGN_MAX_DEG_PER_SEC,
): number {
  const desiredRad = Math.atan2(normal.x, normal.y);
  const diff = Math.atan2(
    Math.sin(desiredRad - currentAngleRad),
    Math.cos(desiredRad - currentAngleRad),
  );
  const maxDeltaRad = (maxDegPerSec * Math.PI * dtSec) / 180;
  const delta = Math.max(-maxDeltaRad, Math.min(maxDeltaRad, diff));
  return currentAngleRad + delta;
}

export type StickLockResult = {
  readonly angularDegPerSec: number;
  readonly inputDir: number;
};

export function applyStickLock(
  angularDegPerSec: number,
  inputDir: number,
  velocity: { readonly x: number; readonly y: number },
  wallNormals: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): StickLockResult {
  if (wallNormals.length === 0) {
    return { angularDegPerSec, inputDir };
  }
  const activeNormals = wallNormals.filter(
    (normal) => velocity.x * normal.x + velocity.y * normal.y < 0,
  );
  if (activeNormals.length === 0) {
    return { angularDegPerSec, inputDir };
  }
  const suppressInput = activeNormals.some(
    (normal) => normal.y > Math.abs(normal.x) || inputDir * normal.x < 0,
  );
  return {
    angularDegPerSec: 0,
    inputDir: suppressInput ? 0 : inputDir,
  };
}
