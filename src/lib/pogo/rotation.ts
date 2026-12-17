import { ROTATION_MAX_DEG_PER_SEC, ROTATION_RAMP_MS } from "./constants";

export function stepAngularVelocity(
  currentDegPerSec: number,
  inputDir: number,
  dtMs: number,
  maxDegPerSec = ROTATION_MAX_DEG_PER_SEC,
  rampMs = ROTATION_RAMP_MS,
): number {
  const target = Math.max(-1, Math.min(1, inputDir)) * maxDegPerSec;
  if (rampMs <= 0) {
    return target;
  }
  const maxDelta = (maxDegPerSec * dtMs) / rampMs;
  const diff = target - currentDegPerSec;
  if (Math.abs(diff) <= maxDelta) {
    return target;
  }
  return currentDegPerSec + Math.sign(diff) * maxDelta;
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
