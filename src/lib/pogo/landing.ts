import {
  BONK_SPIN_DEG_PER_SEC,
  BONK_VX_KEEP,
  BONK_VX_MAX_M_PER_SEC,
  BONK_VY_KEEP,
  PIXELS_PER_METER,
  TIP_ALIGN_MAX_ANGLE_DEG,
} from "./constants";
import { clamp, slopeDegFromUpNormal, type Point2D } from "./coords";
import { defaultTunables, type PogoTunables } from "./tune";

export type ContactPart = "head" | "body" | "stick";
export type LandingOutcome = "clean" | "glancing" | "ouch";

export function classifyLanding(
  contactPart: ContactPart,
  alignmentAngleDeg: number,
  tipAlignMaxAngleDeg = TIP_ALIGN_MAX_ANGLE_DEG,
): LandingOutcome {
  if (contactPart === "head" || contactPart === "body") {
    return "ouch";
  }
  if (Math.abs(alignmentAngleDeg) <= tipAlignMaxAngleDeg) {
    return "clean";
  }
  return "glancing";
}

export type LandingInput = {
  readonly alignmentAngleDeg: number;
  readonly angularVelocityDegPerSec: number;
  readonly charged: boolean;
  readonly contactOffset: Point2D;
  readonly contactPart: ContactPart;
  readonly normal: Point2D;
  readonly velocity: Point2D;
};

export type LandingResolution = {
  readonly angularVelocityDegPerSec: number;
  readonly outcome: LandingOutcome;
  readonly startBounceCycle: boolean;
  readonly velocity: Point2D;
};

function bonkVelocity(velocity: Point2D): Point2D {
  const maxX = BONK_VX_MAX_M_PER_SEC * PIXELS_PER_METER;
  return {
    x: clamp(velocity.x * BONK_VX_KEEP, -maxX, maxX),
    y: velocity.y * BONK_VY_KEEP,
  };
}

function bonkSpinDegPerSec(input: LandingInput): number {
  const cross =
    input.contactOffset.x * input.normal.y -
    input.contactOffset.y * input.normal.x;
  const torqueSign = Math.sign(cross);
  const spinSign =
    torqueSign !== 0 ? torqueSign : -Math.sign(input.angularVelocityDegPerSec);
  return spinSign * BONK_SPIN_DEG_PER_SEC;
}

export function resolveLanding(
  input: LandingInput,
  tune: PogoTunables = defaultTunables(),
): LandingResolution {
  const slopeDeg = slopeDegFromUpNormal({
    x: input.normal.x,
    y: -input.normal.y,
  });
  const alignLimit =
    input.charged && slopeDeg >= tune.chargedSteepSlopeDeg
      ? tune.tipAlignMaxAngleDeg - tune.chargedSteepAlignPenaltyDeg
      : tune.tipAlignMaxAngleDeg;
  const outcome = classifyLanding(
    input.contactPart,
    input.alignmentAngleDeg,
    alignLimit,
  );

  if (outcome === "clean") {
    return {
      angularVelocityDegPerSec: input.angularVelocityDegPerSec,
      outcome,
      startBounceCycle: true,
      velocity: input.velocity,
    };
  }

  return {
    angularVelocityDegPerSec: bonkSpinDegPerSec(input),
    outcome,
    startBounceCycle: false,
    velocity: bonkVelocity(input.velocity),
  };
}
