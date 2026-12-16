import {
  BONK_MIN_RECOIL_M_PER_SEC,
  BONK_NORMAL_RESTITUTION,
  BONK_SPIN_BODY_DEG_PER_SEC,
  BONK_SPIN_HEAD_DEG_PER_SEC,
  BONK_SPIN_STICK_DEG_PER_SEC,
  BONK_TANGENT_KEEP,
  REPORT_PX_PER_M,
  TIP_ALIGN_MAX_ANGLE_DEG,
} from "./constants";
import { slopeDegFromUpNormal, type Point2D } from "./coords";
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
  readonly cancelBoost: boolean;
  readonly outcome: LandingOutcome;
  readonly startBounceCycle: boolean;
  readonly velocity: Point2D;
};

function spinShockDegPerSec(contactPart: ContactPart): number {
  if (contactPart === "head") {
    return BONK_SPIN_HEAD_DEG_PER_SEC;
  }
  if (contactPart === "body") {
    return BONK_SPIN_BODY_DEG_PER_SEC;
  }
  return BONK_SPIN_STICK_DEG_PER_SEC;
}

function bonkVelocity(velocity: Point2D, normal: Point2D): Point2D {
  const normalComponent = velocity.x * normal.x + velocity.y * normal.y;
  const tangentX = velocity.x - normalComponent * normal.x;
  const tangentY = velocity.y - normalComponent * normal.y;
  const outwardNormalSpeed = Math.max(
    BONK_NORMAL_RESTITUTION * Math.abs(normalComponent),
    BONK_MIN_RECOIL_M_PER_SEC * REPORT_PX_PER_M,
  );
  return {
    x: tangentX * BONK_TANGENT_KEEP + normal.x * outwardNormalSpeed,
    y: tangentY * BONK_TANGENT_KEEP + normal.y * outwardNormalSpeed,
  };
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
      cancelBoost: false,
      outcome,
      startBounceCycle: true,
      velocity: input.velocity,
    };
  }

  const cross =
    input.contactOffset.x * input.normal.y -
    input.contactOffset.y * input.normal.x;
  const spinDirection = Math.sign(cross);

  return {
    angularVelocityDegPerSec:
      input.angularVelocityDegPerSec +
      spinDirection * spinShockDegPerSec(input.contactPart),
    cancelBoost: true,
    outcome,
    startBounceCycle: false,
    velocity: bonkVelocity(input.velocity, input.normal),
  };
}
