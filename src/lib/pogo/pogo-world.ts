import {
  AIR_DRAG_X_PER_SEC,
  AIR_ROTATION_CENTER_FROM_TIP_PX,
  AIR_DRAG_Y_PER_SEC,
  BODY_TO_TIP_PX,
  FIXED_STEP_SEC,
  SPRING_LAUNCH_DAMPING,
  SPRING_LAUNCH_STIFFNESS,
  TIP_RADIUS,
} from "./constants";
import {
  degToRad,
  metersToPx,
  pxToMeters,
  physicsAngleToStage,
  stageAngleToPhysics,
  stagePointToPhysics,
  type Point2D,
  type Pose,
} from "./coords";
import type { PhysicsBody } from "./physics-body";
import { createPhysicsEngine, type PhysicsContact } from "./physics-engine";
import type { PogoSimulationConfig } from "./simulate-types";

export type WorldContact = {
  readonly normal: Point2D;
  readonly offset: Point2D;
};

export type TorsoWorldContact = WorldContact & {
  readonly part: "head" | "body";
};

export type PogoWorld = {
  readonly world: { step(): void };
  readonly torsoBody: PhysicsBody;
  readonly stickBody: PhysicsBody;
  readonly spawnTip: Point2D;
  readonly spawnTorso: Point2D;
  applyAirDrag(): void;
  createPivot(): void;
  hasPivot(): boolean;
  removePivot(): void;
  setMotor(targetLengthM: number, stiffness: number, damping: number): void;
  setKinematics(velocity: Point2D, angularDegPerSec: number): void;
  setAngularVelocity(angularDegPerSec: number): void;
  setAirAngle(angleRad: number): void;
  setChargingAngle(angleRad: number, revertAngleRad: number): boolean;
  jointLengthM(): number;
  torsoPose(): Pose;
  tipPose(): Pose;
  bodyCenterStage(): Point2D;
  contactNormals(): Array<Point2D>;
  tipContact(): WorldContact | null;
  torsoContact(): TorsoWorldContact | null;
  setJointLength(lengthM: number): void;
  reset(): void;
  terrainPolylines(): Array<Array<Point2D>>;
  destroy(): void;
};

function poseOf(body: PhysicsBody): Pose {
  const translation = body.translation();
  return {
    angleRad: physicsAngleToStage(body.rotation()),
    x: metersToPx(translation.x),
    y: -metersToPx(translation.y),
  };
}

export function createPogoWorld(
  api: WebAssembly.Module,
  config: PogoSimulationConfig,
): PogoWorld {
  const engine = createPhysicsEngine(api, config.terrain);
  const { stick: stickBody, torso: torsoBody } = engine;

  const spawnTip = stagePointToPhysics({
    x: config.spawn.x,
    y: config.spawn.y - TIP_RADIUS,
  });
  const spawnTorso = {
    x: spawnTip.x,
    y: spawnTip.y + pxToMeters(BODY_TO_TIP_PX),
  };
  const restLengthM = pxToMeters(BODY_TO_TIP_PX);

  let pivotAnchor: Point2D | null = null;

  function jointLengthM(): number {
    const torso = torsoBody.translation();
    const tip = stickBody.translation();
    return Math.hypot(torso.x - tip.x, torso.y - tip.y);
  }

  function toContact({ normal, point }: PhysicsContact): WorldContact {
    const center = torsoBody.translation();
    return {
      normal,
      offset: {
        x: point.x - metersToPx(center.x),
        y: point.y + metersToPx(center.y),
      },
    };
  }

  function removePivot(): void {
    pivotAnchor = null;
    engine.setPivot(null);
  }

  function reset(): void {
    removePivot();
    torsoBody.setTranslation(spawnTorso, true);
    torsoBody.setRotation(0, true);
    torsoBody.setLinvel({ x: 0, y: 0 }, true);
    torsoBody.setAngvel(0, true);
    stickBody.setTranslation(spawnTip, true);
    stickBody.setRotation(0, true);
    stickBody.setLinvel({ x: 0, y: 0 }, true);
    stickBody.setAngvel(0, true);
    engine.setMotor(
      restLengthM,
      SPRING_LAUNCH_STIFFNESS,
      SPRING_LAUNCH_DAMPING,
    );
  }

  reset();

  const airDragX = Math.exp(-AIR_DRAG_X_PER_SEC * FIXED_STEP_SEC);
  const airDragY = Math.exp(-AIR_DRAG_Y_PER_SEC * FIXED_STEP_SEC);

  return {
    applyAirDrag(): void {
      for (const body of [torsoBody, stickBody]) {
        const velocity = body.linvel();
        body.setLinvel(
          { x: velocity.x * airDragX, y: velocity.y * airDragY },
          true,
        );
      }
    },
    bodyCenterStage(): Point2D {
      const translation = torsoBody.translation();
      return { x: metersToPx(translation.x), y: -metersToPx(translation.y) };
    },
    createPivot(): void {
      if (pivotAnchor) {
        return;
      }
      const tip = stickBody.translation();
      pivotAnchor = { x: tip.x, y: tip.y };
      torsoBody.setLinvel({ x: 0, y: 0 }, true);
      stickBody.setLinvel({ x: 0, y: 0 }, true);
      torsoBody.setAngvel(0, true);
      stickBody.setAngvel(0, true);
      engine.setPivot(pivotAnchor);
    },
    destroy() {},
    contactNormals: () =>
      [...engine.tipContacts(), ...engine.torsoContacts()].map(
        ({ normal }) => normal,
      ),
    hasPivot: () => pivotAnchor !== null,
    jointLengthM,
    removePivot,
    reset,
    setAngularVelocity(angularDegPerSec: number): void {
      const angvel = stageAngleToPhysics(degToRad(angularDegPerSec));
      torsoBody.setAngvel(angvel, true);
      stickBody.setAngvel(angvel, true);
    },
    setAirAngle(angleRad: number): void {
      const physicsAngle = stageAngleToPhysics(angleRad);
      const torsoPos = torsoBody.translation();
      const tipPos = stickBody.translation();
      const lengthM = jointLengthM();
      const pivotDistanceM = Math.min(
        lengthM,
        pxToMeters(AIR_ROTATION_CENTER_FROM_TIP_PX),
      );
      const pivotFraction = pivotDistanceM / lengthM;
      const pivot = {
        x: tipPos.x + (torsoPos.x - tipPos.x) * pivotFraction,
        y: tipPos.y + (torsoPos.y - tipPos.y) * pivotFraction,
      };
      const down = {
        x: Math.sin(physicsAngle),
        y: -Math.cos(physicsAngle),
      };
      const nextTorso = {
        x: pivot.x - down.x * (lengthM - pivotDistanceM),
        y: pivot.y - down.y * (lengthM - pivotDistanceM),
      };
      if (engine.isTorsoBlocked(nextTorso, physicsAngle)) {
        return;
      }
      torsoBody.setTranslation(nextTorso, true);
      torsoBody.setRotation(physicsAngle, true);
      stickBody.setRotation(physicsAngle, true);
      stickBody.setTranslation(
        {
          x: pivot.x + down.x * pivotDistanceM,
          y: pivot.y + down.y * pivotDistanceM,
        },
        true,
      );
    },
    setChargingAngle(angleRad: number, revertAngleRad: number): boolean {
      const tip = pivotAnchor ?? stickBody.translation();
      const poseAt = (targetAngleRad: number) => {
        const lengthM = jointLengthM();
        const physicsAngle = stageAngleToPhysics(targetAngleRad);
        return {
          position: {
            x: tip.x - Math.sin(physicsAngle) * lengthM,
            y: tip.y + Math.cos(physicsAngle) * lengthM,
          },
          physicsAngle,
        };
      };
      const proposed = poseAt(angleRad);
      const collides = engine.isTorsoBlocked(
        proposed.position,
        proposed.physicsAngle,
      );
      const applied = collides ? poseAt(revertAngleRad) : proposed;
      if (pivotAnchor) {
        stickBody.setTranslation(pivotAnchor, true);
        stickBody.setLinvel({ x: 0, y: 0 }, true);
      }
      torsoBody.setTranslation(applied.position, true);
      torsoBody.setRotation(applied.physicsAngle, true);
      stickBody.setRotation(applied.physicsAngle, true);
      return collides;
    },
    setJointLength(lengthM: number): void {
      const tip = stickBody.translation();
      const angle = torsoBody.rotation();
      torsoBody.setTranslation(
        {
          x: tip.x - Math.sin(angle) * lengthM,
          y: tip.y + Math.cos(angle) * lengthM,
        },
        true,
      );
    },
    setKinematics(velocity: Point2D, angularDegPerSec: number): void {
      const angvel = stageAngleToPhysics(degToRad(angularDegPerSec));
      torsoBody.setLinvel(velocity, true);
      stickBody.setLinvel(velocity, true);
      torsoBody.setAngvel(angvel, true);
      stickBody.setAngvel(angvel, true);
    },
    setMotor(targetLengthM: number, stiffness: number, damping: number): void {
      engine.setMotor(targetLengthM, stiffness, damping);
    },
    spawnTip,
    spawnTorso,
    stickBody,
    terrainPolylines(): Array<Array<Point2D>> {
      return config.terrain.map((polyline) => [...polyline.points]);
    },
    tipContact() {
      const [contact] = engine.tipContacts();
      return contact ? toContact(contact) : null;
    },
    tipPose: () => poseOf(stickBody),
    torsoBody,
    torsoContact() {
      const [contact] = engine.torsoContacts();
      if (!contact) {
        return null;
      }
      const world = toContact(contact);
      const { angleRad } = poseOf(torsoBody);
      const along =
        world.offset.x * Math.sin(angleRad) -
        world.offset.y * Math.cos(angleRad);
      return { ...world, part: along > 0 ? "head" : "body" };
    },
    torsoPose: () => poseOf(torsoBody),
    world: { step: engine.step },
  };
}
