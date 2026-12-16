import {
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
} from "./constants";

export type RotationModel = {
  readonly accelDegPerSec2: number;
  readonly maxDegPerSec: number;
  readonly releaseDecelDegPerSec2: number;
};

export const ROTATION_MODEL: RotationModel = {
  accelDegPerSec2: ROTATION_ACCEL_DEG_PER_SEC2,
  maxDegPerSec: ROTATION_MAX_DEG_PER_SEC,
  releaseDecelDegPerSec2: ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
};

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
  dtSec: number,
  model: RotationModel,
): number {
  const direction = Math.max(-1, Math.min(1, inputDir));
  if (direction === 0) {
    return moveToward(
      currentDegPerSec,
      0,
      model.releaseDecelDegPerSec2 * dtSec,
    );
  }
  if (currentDegPerSec * direction < 0) {
    return moveToward(
      currentDegPerSec,
      0,
      model.releaseDecelDegPerSec2 * dtSec,
    );
  }
  return moveToward(
    currentDegPerSec,
    direction * model.maxDegPerSec,
    model.accelDegPerSec2 * dtSec,
  );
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
