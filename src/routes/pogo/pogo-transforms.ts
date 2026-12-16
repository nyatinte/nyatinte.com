import { updateCamera, type CameraState } from "../../lib/pogo/camera";
import { MODEL_CANVAS_SIZE_PX } from "../../lib/pogo/constants";
import { cameraPanDirectionX, cameraPanDirectionY } from "../../lib/pogo/keys";
import type { PogoSnapshot } from "../../lib/pogo/simulate-types";
import { BODY_HEIGHT, BODY_WIDTH, STICK_WIDTH, TIP_SIZE } from "./stage-layout";

export type PogoRigElements = {
  readonly body: HTMLDivElement;
  readonly canvas3d?: HTMLCanvasElement;
  readonly sparks: HTMLDivElement;
  readonly stick: HTMLDivElement;
  readonly tip: HTMLDivElement;
  readonly viewport: HTMLDivElement;
  readonly world: HTMLDivElement;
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
    rig.canvas3d.style.transform = `translate3d(${(tip.x - MODEL_CANVAS_SIZE_PX / 2).toFixed(2)}px, ${(tip.y - MODEL_CANVAS_SIZE_PX / 2).toFixed(2)}px, 0)`;
  }
  rig.sparks.style.transform = `translate3d(${(body.x - BODY_WIDTH / 2).toFixed(2)}px, ${(body.y - BODY_HEIGHT / 2).toFixed(2)}px, 0)`;

  const panDirectionX = cameraPanDirectionX(pressedKeys);
  const panDirectionY = cameraPanDirectionY(pressedKeys);
  const view = updateCamera(camera, {
    coarsePointer: window.matchMedia("(hover: none) and (pointer: coarse)")
      .matches,
    dtSec,
    panDirectionX,
    panDirectionY,
    resetCount: snapshot.resetCount,
    targetX: body.x,
    targetY: body.y,
    viewportHeight: rig.viewport.clientHeight,
    viewportWidth: rig.viewport.clientWidth,
  });
  rig.world.style.transform = `translate3d(${view.offsetX}px, ${view.offsetY}px, 0)`;
}
