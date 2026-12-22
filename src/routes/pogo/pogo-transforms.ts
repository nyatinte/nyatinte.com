import { updateCamera, type CameraState } from "../../lib/pogo/camera";
import {
  AIR_ROTATION_CENTER_FROM_TIP_PX,
  MODEL_CANVAS_SIZE_PX,
} from "../../lib/pogo/constants";
import type { Point2D } from "../../lib/pogo/coords";
import { cameraPanDirectionX, cameraPanDirectionY } from "../../lib/pogo/keys";
import type { Canvas3DTarget } from "../../lib/pogo/renderer-3d";
import type { PogoSnapshot } from "../../lib/pogo/simulate-types";
import { BODY_HEIGHT, BODY_WIDTH, STICK_WIDTH, TIP_SIZE } from "./stage-layout";

export function formatCanvas3dTransform(tip: Point2D): string {
  return `translate3d(${(tip.x - MODEL_CANVAS_SIZE_PX / 2).toFixed(2)}px, ${(tip.y - MODEL_CANVAS_SIZE_PX / 2).toFixed(2)}px, 0)`;
}

export type RigTransformElement = {
  readonly style: {
    transform: string;
  };
};

export type RigStickElement = {
  readonly style: {
    blockSize: string;
    transform: string;
  };
};

export type RigViewportElement = {
  readonly clientHeight: number;
  readonly clientWidth: number;
};

export type PogoRigElements = {
  readonly body: RigTransformElement;
  readonly canvas3d?: Canvas3DTarget & RigTransformElement;
  readonly sparks: RigTransformElement;
  readonly stick: RigStickElement;
  readonly tip: RigTransformElement;
  readonly viewport: RigViewportElement;
  readonly world: RigTransformElement;
};

export function applyTransforms(
  rig: PogoRigElements,
  camera: CameraState,
  pressedKeys: ReadonlySet<string>,
  snapshot: PogoSnapshot,
  dtSec: number,
): void {
  const body = snapshot.body;
  const tip = snapshot.tip;
  const stickLength = Math.hypot(tip.x - body.x, tip.y - body.y);

  rig.body.style.transform = `translate3d(${(body.x - BODY_WIDTH / 2).toFixed(2)}px, ${(body.y - BODY_HEIGHT / 2).toFixed(2)}px, 0) rotate(${body.angleRad.toFixed(4)}rad)`;
  rig.stick.style.transform = `translate3d(${(body.x - STICK_WIDTH / 2).toFixed(2)}px, ${body.y.toFixed(2)}px, 0) rotate(${body.angleRad.toFixed(4)}rad)`;
  rig.stick.style.blockSize = `${stickLength.toFixed(2)}px`;
  rig.tip.style.transform = `translate3d(${(tip.x - TIP_SIZE / 2).toFixed(2)}px, ${(tip.y - TIP_SIZE / 2).toFixed(2)}px, 0)`;
  if (rig.canvas3d) {
    rig.canvas3d.style.transform = formatCanvas3dTransform(tip);
  }
  rig.sparks.style.transform = `translate3d(${(body.x - BODY_WIDTH / 2).toFixed(2)}px, ${(body.y - BODY_HEIGHT / 2).toFixed(2)}px, 0)`;

  const stickLengthSafe = stickLength || 1;
  const targetDistanceFromBody = Math.max(
    0,
    stickLength - AIR_ROTATION_CENTER_FROM_TIP_PX,
  );
  const targetX =
    body.x + ((tip.x - body.x) / stickLengthSafe) * targetDistanceFromBody;
  const targetY =
    body.y + ((tip.y - body.y) / stickLengthSafe) * targetDistanceFromBody;
  const panDirectionX = cameraPanDirectionX(pressedKeys);
  const panDirectionY = cameraPanDirectionY(pressedKeys);
  const view = updateCamera(camera, {
    coarsePointer: window.matchMedia("(hover: none) and (pointer: coarse)")
      .matches,
    dtSec,
    panDirectionX,
    panDirectionY,
    resetCount: snapshot.resetCount,
    targetX,
    targetY,
    viewportHeight: rig.viewport.clientHeight,
    viewportWidth: rig.viewport.clientWidth,
  });
  rig.world.style.transform = `translate3d(${view.offsetX}px, ${view.offsetY}px, 0) scale(${view.zoom})`;
}
