import { updateCamera, type CameraState } from "./camera";
import {
  AIR_ROTATION_CENTER_FROM_TIP_PX,
  MODEL_CANVAS_SIZE_PX,
} from "./constants";
import type { Point2D } from "./coords";
import { cameraPanDirectionX, cameraPanDirectionY } from "./keys";
import type { Canvas3DTarget } from "./renderer-3d";
import type { PogoSnapshot } from "./simulate-types";
import { BODY_HEIGHT, BODY_WIDTH, STICK_WIDTH, TIP_SIZE } from "./stage-layout";

const COARSE_POINTER_QUERY = "(hover: none) and (pointer: coarse)";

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

export type ViewportMetrics = {
  readonly coarsePointer: boolean;
  readonly viewportHeight: number;
  readonly viewportWidth: number;
};

export type ViewportMetricsBinding = {
  readonly dispose: () => void;
  readonly metrics: ViewportMetrics;
};

export type PogoRigElements = {
  readonly body: RigTransformElement;
  readonly canvas3d?: Canvas3DTarget & RigTransformElement;
  readonly sparks: RigTransformElement;
  readonly stick: RigStickElement;
  readonly tip: RigTransformElement;
  readonly viewport: ViewportMetrics;
  readonly world: RigTransformElement;
};

export function createViewportMetrics(
  viewport: Element,
): ViewportMetricsBinding {
  const query = window.matchMedia(COARSE_POINTER_QUERY);
  const metrics = {
    coarsePointer: query.matches,
    viewportHeight: viewport.clientHeight,
    viewportWidth: viewport.clientWidth,
  };
  const handleResize = (): void => {
    metrics.viewportHeight = viewport.clientHeight;
    metrics.viewportWidth = viewport.clientWidth;
  };
  const handleQueryChange = (event: MediaQueryListEvent): void => {
    metrics.coarsePointer = event.matches;
  };
  const observer = new ResizeObserver(handleResize);
  observer.observe(viewport);
  query.addEventListener("change", handleQueryChange);
  return {
    dispose: () => {
      observer.disconnect();
      query.removeEventListener("change", handleQueryChange);
    },
    metrics,
  };
}

type TransformSlot = "body" | "canvas3d" | "sparks" | "stick" | "tip" | "world";

export type PogoTransformApplier = {
  apply(
    camera: CameraState,
    pressedKeys: ReadonlySet<string>,
    snapshot: PogoSnapshot,
    dtSec: number,
  ): void;
};

export function createPogoTransformApplier(
  rig: PogoRigElements,
): PogoTransformApplier {
  const written: Record<TransformSlot, string> = {
    body: "",
    canvas3d: "",
    sparks: "",
    stick: "",
    tip: "",
    world: "",
  };
  let stickBlockSize = "";

  const writeTransform = (
    slot: TransformSlot,
    element: RigTransformElement,
    value: string,
  ): void => {
    if (written[slot] === value) {
      return;
    }
    written[slot] = value;
    element.style.transform = value;
  };

  return {
    apply(camera, pressedKeys, snapshot, dtSec) {
      const body = snapshot.body;
      const tip = snapshot.tip;
      const stickLength = Math.hypot(tip.x - body.x, tip.y - body.y);
      const bodyX = (body.x - BODY_WIDTH / 2).toFixed(2);
      const bodyY = (body.y - BODY_HEIGHT / 2).toFixed(2);
      const angle = body.angleRad.toFixed(4);

      writeTransform(
        "body",
        rig.body,
        `translate3d(${bodyX}px, ${bodyY}px, 0) rotate(${angle}rad)`,
      );
      writeTransform(
        "stick",
        rig.stick,
        `translate3d(${(body.x - STICK_WIDTH / 2).toFixed(2)}px, ${body.y.toFixed(2)}px, 0) rotate(${angle}rad)`,
      );
      const nextBlockSize = `${stickLength.toFixed(2)}px`;
      if (stickBlockSize !== nextBlockSize) {
        stickBlockSize = nextBlockSize;
        rig.stick.style.blockSize = nextBlockSize;
      }
      writeTransform(
        "tip",
        rig.tip,
        `translate3d(${(tip.x - TIP_SIZE / 2).toFixed(2)}px, ${(tip.y - TIP_SIZE / 2).toFixed(2)}px, 0)`,
      );
      if (rig.canvas3d) {
        writeTransform("canvas3d", rig.canvas3d, formatCanvas3dTransform(tip));
      }
      writeTransform(
        "sparks",
        rig.sparks,
        `translate3d(${bodyX}px, ${bodyY}px, 0)`,
      );

      const stickLengthSafe = stickLength || 1;
      const targetDistanceFromBody = Math.max(
        0,
        stickLength - AIR_ROTATION_CENTER_FROM_TIP_PX,
      );
      const targetX =
        body.x + ((tip.x - body.x) / stickLengthSafe) * targetDistanceFromBody;
      const targetY =
        body.y + ((tip.y - body.y) / stickLengthSafe) * targetDistanceFromBody;
      const view = updateCamera(camera, {
        coarsePointer: rig.viewport.coarsePointer,
        dtSec,
        panDirectionX: cameraPanDirectionX(pressedKeys),
        panDirectionY: cameraPanDirectionY(pressedKeys),
        resetCount: snapshot.resetCount,
        targetX,
        targetY,
        viewportHeight: rig.viewport.viewportHeight,
        viewportWidth: rig.viewport.viewportWidth,
      });
      writeTransform(
        "world",
        rig.world,
        `translate3d(${view.offsetX}px, ${view.offsetY}px, 0) scale(${view.zoom})`,
      );
    },
  };
}
