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

type MediaQueryListLike = {
  readonly matches: boolean;
  readonly addEventListener: (type: "change", listener: () => void) => void;
  readonly removeEventListener: (type: "change", listener: () => void) => void;
};

export type ViewportMetrics = {
  readonly dispose: () => void;
  readonly getHeight: () => number;
  readonly getWidth: () => number;
  readonly isCoarsePointer: () => boolean;
};

function observeViewportResize(
  viewport: RigViewportElement,
  onResize: () => void,
): () => void {
  if (typeof ResizeObserver !== "function") {
    return () => {};
  }
  const observer = new ResizeObserver(onResize);
  observer.observe(viewport as Element);
  return () => {
    observer.disconnect();
  };
}

export function createViewportMetrics(
  viewport: RigViewportElement,
): ViewportMetrics {
  let width = viewport.clientWidth;
  let height = viewport.clientHeight;
  const mediaQuery: MediaQueryListLike | null =
    typeof matchMedia === "function" ? matchMedia(COARSE_POINTER_QUERY) : null;
  let coarsePointer = mediaQuery?.matches ?? false;
  const handleMediaChange = (): void => {
    coarsePointer = mediaQuery?.matches ?? false;
  };
  mediaQuery?.addEventListener("change", handleMediaChange);
  const stopResize = observeViewportResize(viewport, () => {
    width = viewport.clientWidth;
    height = viewport.clientHeight;
  });
  return {
    dispose: () => {
      stopResize();
      mediaQuery?.removeEventListener("change", handleMediaChange);
    },
    getHeight: () => height,
    getWidth: () => width,
    isCoarsePointer: () => coarsePointer,
  };
}

function createStyleWriter<TStyle extends object, TKey extends keyof TStyle>(
  style: TStyle,
  key: TKey,
): (value: TStyle[TKey]) => void {
  let last: TStyle[TKey] | undefined;
  return (value: TStyle[TKey]) => {
    if (value === last) {
      return;
    }
    last = value;
    style[key] = value;
  };
}

export type PogoTransformApplier = (
  camera: CameraState,
  pressedKeys: ReadonlySet<string>,
  snapshot: PogoSnapshot,
  dtSec: number,
) => void;

export function createPogoTransformApplier(
  rig: PogoRigElements,
  metrics: ViewportMetrics,
): PogoTransformApplier {
  const writeBodyTransform = createStyleWriter(rig.body.style, "transform");
  const writeStickTransform = createStyleWriter(rig.stick.style, "transform");
  const writeStickBlockSize = createStyleWriter(rig.stick.style, "blockSize");
  const writeTipTransform = createStyleWriter(rig.tip.style, "transform");
  const writeCanvas3dTransform = rig.canvas3d
    ? createStyleWriter(rig.canvas3d.style, "transform")
    : null;
  const writeSparksTransform = createStyleWriter(rig.sparks.style, "transform");
  const writeWorldTransform = createStyleWriter(rig.world.style, "transform");

  return (camera, pressedKeys, snapshot, dtSec) => {
    const body = snapshot.body;
    const tip = snapshot.tip;
    const stickLength = Math.hypot(tip.x - body.x, tip.y - body.y);
    const bodyX = (body.x - BODY_WIDTH / 2).toFixed(2);
    const bodyY = (body.y - BODY_HEIGHT / 2).toFixed(2);
    const angle = body.angleRad.toFixed(4);

    writeBodyTransform(
      `translate3d(${bodyX}px, ${bodyY}px, 0) rotate(${angle}rad)`,
    );
    writeStickTransform(
      `translate3d(${(body.x - STICK_WIDTH / 2).toFixed(2)}px, ${body.y.toFixed(2)}px, 0) rotate(${angle}rad)`,
    );
    writeStickBlockSize(`${stickLength.toFixed(2)}px`);
    writeTipTransform(
      `translate3d(${(tip.x - TIP_SIZE / 2).toFixed(2)}px, ${(tip.y - TIP_SIZE / 2).toFixed(2)}px, 0)`,
    );
    writeCanvas3dTransform?.(formatCanvas3dTransform(tip));
    writeSparksTransform(`translate3d(${bodyX}px, ${bodyY}px, 0)`);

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
      coarsePointer: metrics.isCoarsePointer(),
      dtSec,
      panDirectionX: cameraPanDirectionX(pressedKeys),
      panDirectionY: cameraPanDirectionY(pressedKeys),
      resetCount: snapshot.resetCount,
      targetX,
      targetY,
      viewportHeight: metrics.getHeight(),
      viewportWidth: metrics.getWidth(),
    });
    writeWorldTransform(
      `translate3d(${view.offsetX}px, ${view.offsetY}px, 0) scale(${view.zoom})`,
    );
  };
}
