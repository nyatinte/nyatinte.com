import {
  BOOST_APEX_PX,
  CHARGED_APEX_PX,
  GRAVITY_PX_PER_SEC2,
  UNCHARGED_APEX_PX,
} from "./constants";
import { clamp, type Point2D } from "./coords";
import { defaultTunables, type PogoTunables } from "./tune";

export type LaunchInput = {
  readonly boosted: boolean;
  readonly chargeLevel: number;
  readonly impactSpeedPxPerSec: number;
};

export function apexSpeedPxPerSec(apexPx: number): number {
  return Math.sqrt(2 * GRAVITY_PX_PER_SEC2 * Math.max(0, apexPx));
}

export function computeLaunchDirection(
  stickAxis: Point2D,
  contactNormal: Point2D | null,
  slopeNormalPushWeight: number,
): Point2D {
  if (!contactNormal || slopeNormalPushWeight === 0) {
    return stickAxis;
  }
  const pushX = contactNormal.x;
  const pushY = contactNormal.y - 1;
  if (pushX === 0 && pushY === 0) {
    return stickAxis;
  }
  const x = stickAxis.x + slopeNormalPushWeight * pushX;
  const y = stickAxis.y + slopeNormalPushWeight * pushY;
  const length = Math.hypot(x, y);
  if (length === 0) {
    return stickAxis;
  }
  return { x: x / length, y: y / length };
}

export function computeLaunchSpeedPxPerSec(
  input: LaunchInput,
  tune: PogoTunables = defaultTunables(),
): number {
  const idleSpeed = apexSpeedPxPerSec(UNCHARGED_APEX_PX);
  const chargedSpeed = apexSpeedPxPerSec(CHARGED_APEX_PX);
  const boostSpeed = apexSpeedPxPerSec(BOOST_APEX_PX);
  const baseSpeed = input.boosted
    ? boostSpeed
    : idleSpeed + (chargedSpeed - idleSpeed) * clamp(input.chargeLevel, 0, 1);
  const impactRatio = Math.max(
    1,
    Math.max(0, input.impactSpeedPxPerSec) / baseSpeed,
  );
  const surplus =
    tune.impactSurplusGain *
    baseSpeed *
    (Math.pow(impactRatio, tune.impactSurplusExponent) - 1);
  return baseSpeed + surplus;
}
