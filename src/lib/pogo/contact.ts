import { cancelBoost, handleContactBoost } from "./boost";
import {
  BODY_TO_TIP_PX,
  BONK_SPRING_LOCK_MS,
  GRAVITY_M_PER_SEC2,
  OUCH_FLASH_MS,
  SPRING_CHARGE_DAMPING,
  SPRING_CHARGE_STIFFNESS,
  STICK_MASS_KG,
  TORSO_MASS_KG,
} from "./constants";
import {
  computeChargeLevel,
  computeCompressionPx,
  computeContactChargeMs,
  computeContactDurationMs,
} from "./charge";
import {
  alignmentDegrees,
  degToRad,
  isInsideBox,
  normalImpactSpeed,
  pxToMeters,
  rapierVelocityToStage,
  slopeDegFromUpNormal,
  stageVelocityToRapier,
  type Point2D,
} from "./coords";
import { resolveLanding, type LandingResolution } from "./landing";
import { evaluateTipPivot, estimatePivotLateralForceN } from "./pivot";
import type { PogoWorld, WorldContact } from "./rapier-world";
import type { SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import type { PogoTunables } from "./tune";

const REST_LENGTH_M = pxToMeters(BODY_TO_TIP_PX);
const TOTAL_MASS_KG = TORSO_MASS_KG + STICK_MASS_KG;
const COM_FROM_TIP_M =
  (pxToMeters(BODY_TO_TIP_PX) * TORSO_MASS_KG) / TOTAL_MASS_KG;

export function updatePivot(
  rig: PogoWorld,
  state: SimulationState,
  accelDegPerSec2: number,
): void {
  if (!state.groundNormal) {
    rig.removePivot();
    return;
  }
  const slopeDeg = slopeDegFromUpNormal(state.groundNormal);
  const decision = evaluateTipPivot({
    grounded: true,
    lateralForceN: estimatePivotLateralForceN({
      angularAccelRadPerSec2: degToRad(accelDegPerSec2),
      centerOfMassDistanceM: COM_FROM_TIP_M,
      gravityMPerSec2: GRAVITY_M_PER_SEC2,
      slopeRad: degToRad(slopeDeg),
      totalMassKg: TOTAL_MASS_KG,
    }),
    slopeDeg,
  });
  if (decision.lock) {
    rig.createPivot();
  } else {
    rig.removePivot();
  }
}

function applyLandingResolution(
  rig: PogoWorld,
  state: SimulationState,
  resolution: LandingResolution,
): void {
  rig.setKinematics(
    stageVelocityToRapier(resolution.velocity),
    resolution.angularVelocityDegPerSec,
  );
  state.appliedAngularDegPerSec = resolution.angularVelocityDegPerSec;
  if (resolution.cancelBoost) {
    state.boostState = cancelBoost();
    state.previousLaunchBoosted = false;
    state.impactSpeedPxPerSec = 0;
  }
  rig.removePivot();
  state.phase = "air";
  state.chargeMs = 0;
  state.compressionPx = 0;
  state.groundNormal = null;
  state.springLockRemainingMs = BONK_SPRING_LOCK_MS;
  state.ouchFlashRemainingMs = OUCH_FLASH_MS;
}

function startCharge(
  rig: PogoWorld,
  config: PogoSimulationConfig,
  state: SimulationState,
  input: PogoInputState,
  contact: WorldContact,
  previousStickVelocity: Point2D,
  accelDegPerSec2: number,
  tune: PogoTunables,
  wasTorsoOnFloor: boolean,
): void {
  const normal = contact.normal;
  const normalRapier = { x: normal.x, y: -normal.y };
  const velocityStage = rapierVelocityToStage(previousStickVelocity);
  const normalImpactSpeedPxPerSec = normalImpactSpeed(velocityStage, normal);
  state.impactSpeedPxPerSec = Math.hypot(velocityStage.x, velocityStage.y);
  const resolution = resolveLanding(
    {
      alignmentAngleDeg: alignmentDegrees(
        rig.torsoBody.rotation(),
        normalRapier,
      ),
      angularVelocityDegPerSec: state.appliedAngularDegPerSec,
      charged: input.jump,
      contactOffset: contact.offset,
      contactPart: "stick",
      normal,
      velocity: velocityStage,
    },
    tune,
  );
  if (resolution.outcome !== "clean") {
    applyLandingResolution(rig, state, resolution);
    return;
  }
  if (wasTorsoOnFloor) {
    state.appliedAngularDegPerSec = 0;
  }

  state.chargeMs = computeContactChargeMs(
    {
      held: input.jump,
      pressStartedAtMs: state.pressStartedAtMs,
      releasedAtMs: state.releasedAtMs,
    },
    state.simTimeMs,
    tune,
  );
  state.launchOnRelease = input.jump;
  state.contactRemainingMs = computeContactDurationMs(
    normalImpactSpeedPxPerSec,
    input.jump,
    tune,
  );
  state.boostState = handleContactBoost(state.boostState, {
    isTipContact: true,
    jumpHeld: input.jump,
  });
  if (!input.jump) {
    state.previousLaunchBoosted = false;
  }
  state.compressionPx = computeCompressionPx(
    computeChargeLevel(state.chargeMs, tune),
    state.boostState.ready && input.jump,
    tune,
  );
  state.ouchFlashRemainingMs = 0;
  state.phase = "charging";
  state.groundNormal = normalRapier;
  rig.setMotor(
    REST_LENGTH_M - pxToMeters(state.compressionPx),
    SPRING_CHARGE_STIFFNESS,
    SPRING_CHARGE_DAMPING,
  );
  updatePivot(rig, state, accelDegPerSec2);
  if (isInsideBox(rig.bodyCenterStage(), config.goalZone)) {
    state.reachedGoal = true;
  }
}

export function resolveContacts(
  rig: PogoWorld,
  config: PogoSimulationConfig,
  state: SimulationState,
  input: PogoInputState,
  previousStickVelocity: Point2D,
  accelDegPerSec2: number,
  tune: PogoTunables,
): void {
  const tipContact = rig.tipContact();
  const torsoContact = rig.torsoContact();
  const torsoTouching = torsoContact !== null;
  let failedThisStep = false;

  if (torsoTouching && !state.torsoWasTouching) {
    applyLandingResolution(
      rig,
      state,
      resolveLanding(
        {
          alignmentAngleDeg: 90,
          angularVelocityDegPerSec: state.appliedAngularDegPerSec,
          charged: input.jump,
          contactOffset: torsoContact.offset,
          contactPart: torsoContact.part,
          normal: torsoContact.normal,
          velocity: rapierVelocityToStage(previousStickVelocity),
        },
        tune,
      ),
    );
    failedThisStep = true;
  }
  const wasTorsoOnFloor = state.torsoWasTouching;
  state.torsoWasTouching = torsoTouching;

  if (
    tipContact &&
    !state.tipWasGrounded &&
    !failedThisStep &&
    !torsoTouching &&
    state.springLockRemainingMs <= 0
  ) {
    startCharge(
      rig,
      config,
      state,
      input,
      tipContact,
      previousStickVelocity,
      accelDegPerSec2,
      tune,
      wasTorsoOnFloor,
    );
  } else if (!tipContact && state.phase !== "air") {
    rig.removePivot();
    state.phase = "air";
    state.chargeMs = 0;
    state.compressionPx = 0;
    state.groundNormal = null;
  }
  state.tipWasGrounded =
    tipContact !== null && !torsoTouching && state.springLockRemainingMs <= 0;
}
