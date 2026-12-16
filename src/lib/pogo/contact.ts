import { handleContactBoost } from "./boost";
import {
  BODY_TO_TIP_PX,
  BONK_JUMP_LOCK_MS,
  BONK_STUNNED_MS,
  OUCH_FLASH_MS,
  SPRING_CHARGE_DAMPING,
  SPRING_CHARGE_STIFFNESS,
} from "./constants";
import {
  computeChargeLevel,
  computeCompressionPx,
  computeContactChargeMs,
  computeContactDurationMs,
  safeMinJointLengthPx,
} from "./charge";
import {
  alignmentDegrees,
  degToRad,
  isInsideBox,
  metersToPx,
  normalImpactSpeed,
  pxToMeters,
  rapierVelocityToStage,
  stageVelocityToRapier,
  type Point2D,
} from "./coords";
import { resolveLanding, type LandingResolution } from "./landing";
import type { PogoWorld, WorldContact } from "./rapier-world";
import type { SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";
import type { PogoTunables } from "./tune";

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
  state.impactSpeedPxPerSec = 0;
  rig.removePivot();
  state.phase = "air";
  state.chargeMs = 0;
  state.compressionPx = 0;
  state.groundNormal = null;
  state.stunnedTimerMs = BONK_STUNNED_MS;
  state.jumpTimerMs = BONK_JUMP_LOCK_MS;
  state.ouchFlashRemainingMs = OUCH_FLASH_MS;
}

export function triggerPlantedLeanBonk(
  rig: PogoWorld,
  state: SimulationState,
): void {
  if (!state.groundNormal) {
    return;
  }
  const normalStage = { x: state.groundNormal.x, y: -state.groundNormal.y };
  const torsoPose = rig.torsoPose();
  const tipPose = rig.tipPose();
  const contactOffset = {
    x: tipPose.x - torsoPose.x,
    y: tipPose.y - torsoPose.y,
  };
  const jointLengthPx = metersToPx(rig.jointLengthM());
  const omegaRad = degToRad(state.appliedAngularDegPerSec);
  const velocity = {
    x: jointLengthPx * Math.cos(torsoPose.angleRad) * omegaRad,
    y: jointLengthPx * Math.sin(torsoPose.angleRad) * omegaRad,
  };
  applyLandingResolution(
    rig,
    state,
    resolveLanding({
      angularVelocityDegPerSec: state.appliedAngularDegPerSec,
      contactOffset,
      contactPart: "body",
      normal: normalStage,
      velocity,
    }),
  );
}

function startCharge(
  rig: PogoWorld,
  config: PogoSimulationConfig,
  state: SimulationState,
  input: PogoInputState,
  contact: WorldContact,
  previousStickVelocity: Point2D,
  tune: PogoTunables,
): void {
  const normal = contact.normal;
  const normalRapier = { x: normal.x, y: -normal.y };
  const velocityStage = rapierVelocityToStage(previousStickVelocity);
  const normalImpactSpeedPxPerSec = normalImpactSpeed(velocityStage, normal);
  state.impactSpeedPxPerSec = Math.hypot(velocityStage.x, velocityStage.y);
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
    tune,
  );
  state.boostState = handleContactBoost(state.boostState, input.jump);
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
  const alignDeg = alignmentDegrees(rig.torsoBody.rotation(), normalRapier);
  const minLengthPx = safeMinJointLengthPx(alignDeg);
  const targetLengthPx = Math.max(
    minLengthPx,
    BODY_TO_TIP_PX - state.compressionPx,
  );
  rig.setMotor(
    pxToMeters(targetLengthPx),
    SPRING_CHARGE_STIFFNESS,
    SPRING_CHARGE_DAMPING,
  );
  rig.createPivot();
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
  previousTorsoVelocity: Point2D,
  tune: PogoTunables,
): void {
  const tipContact = rig.tipContact();
  const torsoContact = rig.torsoContact();
  const torsoTouching = torsoContact !== null;
  let failedThisStep = false;

  if (state.stunnedTimerMs <= 0 && torsoTouching && !state.torsoWasTouching) {
    applyLandingResolution(
      rig,
      state,
      resolveLanding({
        angularVelocityDegPerSec: state.appliedAngularDegPerSec,
        contactOffset: torsoContact.offset,
        contactPart: torsoContact.part,
        normal: torsoContact.normal,
        velocity: rapierVelocityToStage(previousTorsoVelocity),
      }),
    );
    failedThisStep = true;
  }
  state.torsoWasTouching = torsoTouching;

  if (
    tipContact &&
    !state.tipWasGrounded &&
    state.phase !== "charging" &&
    !failedThisStep &&
    !torsoTouching &&
    state.stunnedTimerMs <= 0
  ) {
    startCharge(
      rig,
      config,
      state,
      input,
      tipContact,
      previousStickVelocity,
      tune,
    );
  } else if (!tipContact && state.phase !== "air" && !rig.hasPivot()) {
    rig.removePivot();
    state.phase = "air";
    state.chargeMs = 0;
    state.compressionPx = 0;
    state.groundNormal = null;
  }
  state.tipWasGrounded =
    state.phase === "charging" ||
    (tipContact !== null && !torsoTouching && state.stunnedTimerMs <= 0);
}
