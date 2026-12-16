import {
  AIR_DRAG_Y_PER_SEC,
  BOOST_BP_BONUS,
  BOOST_POWER_COEFFICIENT,
  BOOST_POWER_EXPONENT,
  BOOST_POWER_MAX,
  BOOST_POWER_NORMAL_FLOOR,
  BP_APEX_TABLE_M,
  BP_SPEED_UNITS_PER_M_PER_SEC,
  CONSECUTIVE_BOOST_BP_BONUS,
  GRAVITY_PX_PER_SEC2,
  LAUNCH_NORMAL_WEIGHT,
  LAUNCH_STICK_WEIGHT,
  REPORT_BODY_HEIGHT_M,
  REPORT_PX_PER_M,
  UNCHARGED_APEX_BODY_HEIGHTS,
  UNCHARGED_APEX_PX,
} from "./constants";
import { clamp, type Point2D } from "./coords";

export type LaunchInput = {
  readonly boosted: boolean;
  readonly chargeLevel: number;
  readonly consecutiveBoost: boolean;
  readonly impactSpeedPxPerSec: number;
};

export function apexSpeedPxPerSec(apexPx: number): number {
  const target = Math.max(0, apexPx);
  if (target === 0) {
    return 0;
  }
  const k = AIR_DRAG_Y_PER_SEC;
  const g = GRAVITY_PX_PER_SEC2;
  const heightAt = (speed: number): number =>
    speed / k - (g / (k * k)) * Math.log(1 + (k * speed) / g);
  let low = 0;
  let high = Math.sqrt(2 * g * target);
  while (heightAt(high) < target) {
    high *= 2;
  }
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2;
    if (heightAt(mid) < target) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

export function computeLaunchDirection(
  stickAxis: Point2D,
  contactNormal: Point2D | null,
  stickWeight = LAUNCH_STICK_WEIGHT,
  normalWeight = LAUNCH_NORMAL_WEIGHT,
): Point2D {
  if (!contactNormal) {
    return stickAxis;
  }
  const x = stickWeight * stickAxis.x + normalWeight * contactNormal.x;
  const y = stickWeight * stickAxis.y + normalWeight * contactNormal.y;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

export function computeBoostPower(impactSpeedPxPerSec: number): number {
  const reportSpeedMps = Math.max(0, impactSpeedPxPerSec) / REPORT_PX_PER_M;
  const speedUnits = reportSpeedMps * BP_SPEED_UNITS_PER_M_PER_SEC;
  return Math.min(
    BOOST_POWER_MAX,
    Math.pow(speedUnits, BOOST_POWER_EXPONENT) * BOOST_POWER_COEFFICIENT,
  );
}

export function apexHeightMFromBp(bp: number): number {
  const clamped = Math.min(
    BOOST_POWER_MAX,
    Math.max(BOOST_POWER_NORMAL_FLOOR, bp),
  );
  for (let index = 1; index < BP_APEX_TABLE_M.length; index += 1) {
    const [bpFrom, heightFrom] = BP_APEX_TABLE_M[index - 1];
    const [bpTo, heightTo] = BP_APEX_TABLE_M[index];
    if (clamped <= bpTo) {
      const ratio = (clamped - bpFrom) / (bpTo - bpFrom);
      return heightFrom + (heightTo - heightFrom) * ratio;
    }
  }
  return BP_APEX_TABLE_M.at(-1)![1];
}

export function apexPxFromBp(bp: number): number {
  return apexHeightMFromBp(bp) * REPORT_PX_PER_M;
}

export function computeLaunchBp(input: {
  readonly boosted: boolean;
  readonly consecutiveBoost: boolean;
  readonly impactSpeedPxPerSec: number;
}): number {
  const impactBp = computeBoostPower(input.impactSpeedPxPerSec);
  if (input.boosted) {
    const bonus = input.consecutiveBoost
      ? CONSECUTIVE_BOOST_BP_BONUS
      : BOOST_BP_BONUS;
    return Math.min(
      BOOST_POWER_MAX,
      Math.max(BOOST_POWER_NORMAL_FLOOR + bonus, impactBp),
    );
  }
  return Math.min(
    BOOST_POWER_MAX,
    Math.max(BOOST_POWER_NORMAL_FLOOR, impactBp),
  );
}

export function computeLaunchSpeedPxPerSec(input: LaunchInput): number {
  const unchargedApexM = UNCHARGED_APEX_BODY_HEIGHTS * REPORT_BODY_HEIGHT_M;
  if (input.boosted) {
    return apexSpeedPxPerSec(apexPxFromBp(computeLaunchBp(input)));
  }
  const chargeLevel = clamp(input.chargeLevel, 0, 1);
  if (chargeLevel === 0) {
    return apexSpeedPxPerSec(UNCHARGED_APEX_PX);
  }
  const normalApexM = apexHeightMFromBp(computeLaunchBp(input));
  const apexM = unchargedApexM + (normalApexM - unchargedApexM) * chargeLevel;
  return apexSpeedPxPerSec(apexM * REPORT_PX_PER_M);
}
