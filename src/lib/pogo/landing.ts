import {
  BONK_SPIN_DEG_PER_SEC,
  BONK_VX_KEEP,
  BONK_VX_MAX_M_PER_SEC,
  PIXELS_PER_METER,
} from "./constants";
import { clamp, type Point2D } from "./coords";

export type ContactPart = "head" | "body" | "stick";
export type LandingOutcome = "clean" | "ouch";

export function classifyLanding(contactPart: ContactPart): LandingOutcome {
  return contactPart === "stick" ? "clean" : "ouch";
}

export type LandingInput = {
  readonly angularVelocityDegPerSec: number;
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
    y: 0,
  };
}

function bonkSpinDegPerSec(input: LandingInput): number {
  const cross =
    input.contactOffset.x * input.normal.y -
    input.contactOffset.y * input.normal.x;
  const torqueSign = Math.sign(cross);
  const spinSign =
    torqueSign !== 0
      ? torqueSign
      : -Math.sign(input.angularVelocityDegPerSec) || 1;
  return spinSign * BONK_SPIN_DEG_PER_SEC;
}

export function resolveLanding(input: LandingInput): LandingResolution {
  const outcome = classifyLanding(input.contactPart);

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
