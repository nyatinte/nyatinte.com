import {
  accumulateAirborneRotation,
  consumeBoostOnLaunch,
  createBoostState,
} from "./boost";
import {
  computeChargeLevel,
  computeCompressionPx,
  safeMinJointLengthPx,
} from "./charge";
import {
  BOUNCE_ANGULAR_KEEP,
  BODY_TO_TIP_PX,
  FIXED_STEP_MS,
  FIXED_STEP_SEC,
  PLANTED_LEAN_MAX_DEG,
  SAFE_MIN_JOINT_LENGTH_PX,
  SPRING_CHARGE_DAMPING,
  SPRING_CHARGE_STIFFNESS,
  SPRING_LAUNCH_DAMPING,
  SPRING_LAUNCH_STIFFNESS,
} from "./constants";
import {
  alignmentDegrees,
  degToRad,
  pxToMeters,
  rapierVelocityToStage,
  stageAngleToRapier,
} from "./coords";
import { resolveContacts, triggerPlantedLeanBonk } from "./contact";
import { computeLaunchDirection, computeLaunchSpeedPxPerSec } from "./launch";
import type { PogoWorld } from "./rapier-world";
import { shouldCountFall, type RespawnReason } from "./respawn";
import { applyStickLock, stepAngularVelocity } from "./rotation";
import type { PogoTunables } from "./tune";
import type { SimulationState } from "./simulate-state";
import type { PogoInputState, PogoSimulationConfig } from "./simulate-types";

const REST_LENGTH_M = pxToMeters(BODY_TO_TIP_PX);
const SAFE_MIN_JOINT_LENGTH_M = pxToMeters(SAFE_MIN_JOINT_LENGTH_PX);

function clampJointClosingSpeed(rig: PogoWorld): void {
  const rot = rig.torsoBody.rotation();
  const axis = { x: -Math.sin(rot), y: Math.cos(rot) };
  const torsoVel = rig.torsoBody.linvel();
  const stickVel = rig.stickBody.linvel();
  const relAxisVel =
    (torsoVel.x - stickVel.x) * axis.x + (torsoVel.y - stickVel.y) * axis.y;
  const clearanceM = Math.max(0, rig.jointLengthM() - SAFE_MIN_JOINT_LENGTH_M);
  const minAxisVel = -clearanceM / FIXED_STEP_SEC;
  if (relAxisVel >= minAxisVel) {
    return;
  }
  const delta = minAxisVel - relAxisVel;
  rig.torsoBody.setLinvel(
    {
      x: torsoVel.x + delta * axis.x,
      y: torsoVel.y + delta * axis.y,
    },
    true,
  );
}

function rotationInput(input: PogoInputState): number {
  return (input.right ? 1 : 0) - (input.left ? 1 : 0);
}

function launch(
  rig: PogoWorld,
  state: SimulationState,
  input: PogoInputState,
  tune: PogoTunables,
): void {
  const launchBoost = consumeBoostOnLaunch(state.boostState, input.jump);
  state.boostState = launchBoost.nextState;
  if (launchBoost.boosted) {
    state.boostLaunchCount += 1;
  }
  const consecutiveBoost = launchBoost.boosted && state.previousLaunchBoosted;
  const speedPxPerSec = computeLaunchSpeedPxPerSec({
    boosted: launchBoost.boosted,
    chargeLevel: computeChargeLevel(state.chargeMs, tune),
    consecutiveBoost,
    impactSpeedPxPerSec: state.impactSpeedPxPerSec,
  });
  state.previousLaunchBoosted = launchBoost.boosted;
  const rot = rig.torsoBody.rotation();
  const axis = { x: -Math.sin(rot), y: Math.cos(rot) };
  const launchDirection = computeLaunchDirection(
    axis,
    state.groundNormal,
    tune.launchStickWeight,
    tune.launchNormalWeight,
  );
  const velocity = rig.stickBody.linvel();
  const directionSpeed =
    velocity.x * launchDirection.x + velocity.y * launchDirection.y;
  const launchSpeedM = pxToMeters(speedPxPerSec);
  state.appliedAngularDegPerSec *= BOUNCE_ANGULAR_KEEP;
  rig.setJointLength(REST_LENGTH_M);
  rig.setMotor(REST_LENGTH_M, SPRING_LAUNCH_STIFFNESS, SPRING_LAUNCH_DAMPING);
  rig.setKinematics(
    {
      x: velocity.x + (launchSpeedM - directionSpeed) * launchDirection.x,
      y: velocity.y + (launchSpeedM - directionSpeed) * launchDirection.y,
    },
    state.appliedAngularDegPerSec,
  );
  rig.removePivot();
  state.phase = "air";
  state.chargeMs = 0;
  state.compressionPx = 0;
  state.groundNormal = null;
}

export function stepPogo(
  rig: PogoWorld,
  config: PogoSimulationConfig,
  state: SimulationState,
  input: PogoInputState,
  tune: PogoTunables,
): void {
  state.simTimeMs += FIXED_STEP_MS;
  state.stunnedTimerMs = Math.max(0, state.stunnedTimerMs - FIXED_STEP_MS);
  state.jumpTimerMs = Math.max(0, state.jumpTimerMs - FIXED_STEP_MS);
  if (input.jump && !state.prevHeld) {
    state.pressStartedAtMs = state.simTimeMs;
    state.releasedAtMs = null;
  } else if (!input.jump && state.prevHeld) {
    state.releasedAtMs = state.simTimeMs;
  }
  state.prevHeld = input.jump;

  const stickVelocity = rig.stickBody.linvel();
  const torsoVelocity = rig.torsoBody.linvel();
  const wallNormals = rig
    .contactNormals()
    .filter(
      (normal) => normal.y > 0 || Math.abs(normal.x) > Math.abs(normal.y),
    );
  const locked = applyStickLock(
    state.appliedAngularDegPerSec,
    rotationInput(input),
    rapierVelocityToStage(torsoVelocity),
    wallNormals,
  );
  state.appliedAngularDegPerSec = locked.angularDegPerSec;
  const previousDegPerSec = state.appliedAngularDegPerSec;
  const nextDegPerSec = stepAngularVelocity(
    previousDegPerSec,
    locked.inputDir,
    FIXED_STEP_SEC,
    {
      accelDegPerSec2: tune.rotationMaxDegPerSec / tune.rotationRampSec,
      maxDegPerSec: tune.rotationMaxDegPerSec,
      releaseDecelDegPerSec2: tune.rotationReleaseDecelDegPerSec2,
    },
  );
  state.appliedAngularDegPerSec = nextDegPerSec;
  if (rotationInput(input) !== 0) {
    state.boostState = accumulateAirborneRotation(
      state.boostState,
      nextDegPerSec * FIXED_STEP_SEC,
    );
  }

  let launched = false;
  if (state.phase === "charging") {
    if (state.launchOnRelease && !input.jump && state.jumpTimerMs <= 0) {
      launch(rig, state, input, tune);
      launched = true;
    } else {
      if (input.jump) {
        state.chargeMs += FIXED_STEP_MS;
      }
      state.compressionPx = computeCompressionPx(
        computeChargeLevel(state.chargeMs, tune),
        state.boostState.ready && input.jump,
        tune,
      );
      const alignDeg = state.groundNormal
        ? alignmentDegrees(rig.torsoBody.rotation(), state.groundNormal)
        : 0;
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
      state.contactRemainingMs -= FIXED_STEP_MS;
      if (state.contactRemainingMs <= 0 && state.jumpTimerMs <= 0) {
        launch(rig, state, input, tune);
        launched = true;
      }
    }
  }

  rig.setAngularVelocity(
    launched ? state.appliedAngularDegPerSec : nextDegPerSec,
  );
  clampJointClosingSpeed(rig);
  if (state.phase === "air") {
    rig.applyAirDrag();
  }
  const preStepAngleRad = rig.torsoPose().angleRad;
  rig.world.step();
  let leanBonked = false;
  if (state.phase === "charging") {
    const proposedAngleRad =
      preStepAngleRad + degToRad(nextDegPerSec * FIXED_STEP_SEC);
    const prevAlignDeg = state.groundNormal
      ? alignmentDegrees(
          stageAngleToRapier(preStepAngleRad),
          state.groundNormal,
        )
      : 0;
    const proposedAlignDeg = state.groundNormal
      ? alignmentDegrees(
          stageAngleToRapier(proposedAngleRad),
          state.groundNormal,
        )
      : 0;
    if (
      state.groundNormal &&
      proposedAlignDeg > PLANTED_LEAN_MAX_DEG &&
      proposedAlignDeg > prevAlignDeg + 1e-6
    ) {
      rig.setChargingAngle(proposedAngleRad, preStepAngleRad);
      triggerPlantedLeanBonk(rig, state);
      leanBonked = true;
    } else {
      const reverted = rig.setChargingAngle(proposedAngleRad, preStepAngleRad);
      if (reverted) {
        state.appliedAngularDegPerSec = 0;
        rig.setAngularVelocity(0);
      }
    }
  }
  state.physicsStepCount += 1;

  if (!leanBonked) {
    resolveContacts(
      rig,
      config,
      state,
      input,
      stickVelocity,
      torsoVelocity,
      tune,
    );
  }

  if (state.ouchFlashRemainingMs > 0) {
    state.ouchFlashRemainingMs = Math.max(
      0,
      state.ouchFlashRemainingMs - FIXED_STEP_MS,
    );
  }
}

export function resetPogo(
  rig: PogoWorld,
  state: SimulationState,
  input: PogoInputState,
): void {
  rig.reset();
  state.phase = "air";
  state.chargeMs = 0;
  state.compressionPx = 0;
  state.contactRemainingMs = 0;
  state.impactSpeedPxPerSec = 0;
  state.launchOnRelease = false;
  state.boostState = createBoostState();
  state.previousLaunchBoosted = false;
  state.ouchFlashRemainingMs = 0;
  state.stunnedTimerMs = 0;
  state.jumpTimerMs = 0;
  state.reachedGoal = false;
  state.appliedAngularDegPerSec = 0;
  state.groundNormal = null;
  state.tipWasGrounded = false;
  state.torsoWasTouching = false;
  state.prevHeld = input.jump;
  state.pressStartedAtMs = input.jump ? state.simTimeMs : null;
  state.releasedAtMs = null;
  state.resetCount += 1;
}

export function respawnPogo(
  rig: PogoWorld,
  state: SimulationState,
  input: PogoInputState,
  reason: RespawnReason,
): void {
  if (shouldCountFall(reason)) {
    state.respawns += 1;
  }
  resetPogo(rig, state, input);
}
