import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createCameraState, updateCamera } from "../../lib/pogo/camera";
import {
  AIR_ROTATION_CENTER_FROM_TIP_PX,
  MODEL_CANVAS_SIZE_PX,
} from "../../lib/pogo/constants";
import { cameraPanDirectionX, cameraPanDirectionY } from "../../lib/pogo/keys";
import type { PogoSnapshot } from "../../lib/pogo/simulate-types";
import {
  createPogoTransformApplier,
  createViewportMetrics,
  type PogoRigElements,
  type RigStickElement,
  type RigViewportElement,
} from "./pogo-transforms";
import {
  BODY_HEIGHT,
  BODY_WIDTH,
  SPAWN,
  STICK_WIDTH,
  TIP_SIZE,
} from "./stage-layout";

type StyleStub = RigStickElement & {
  readonly writes: Array<string>;
};

function createStyleStub(): StyleStub {
  const writes: Array<string> = [];
  let blockSize = "";
  let transform = "";
  return {
    style: {
      get blockSize() {
        return blockSize;
      },
      set blockSize(next: string) {
        blockSize = next;
        writes.push(`blockSize:${next}`);
      },
      get transform() {
        return transform;
      },
      set transform(next: string) {
        transform = next;
        writes.push(`transform:${next}`);
      },
    },
    writes,
  };
}

function createViewportStub(width: number, height: number) {
  let currentWidth = width;
  let currentHeight = height;
  let reads = 0;
  return {
    element: {
      get clientHeight() {
        reads += 1;
        return currentHeight;
      },
      get clientWidth() {
        reads += 1;
        return currentWidth;
      },
    } satisfies RigViewportElement,
    reads: () => reads,
    resize(nextWidth: number, nextHeight: number): void {
      currentWidth = nextWidth;
      currentHeight = nextHeight;
    },
  };
}

function createRig(viewport: RigViewportElement) {
  const body = createStyleStub();
  const canvas3d = createStyleStub();
  const sparks = createStyleStub();
  const stick = createStyleStub();
  const tip = createStyleStub();
  const world = createStyleStub();
  const rig: PogoRigElements = {
    body,
    canvas3d: {
      addEventListener: () => undefined,
      getContext: () => null,
      height: MODEL_CANVAS_SIZE_PX,
      removeEventListener: () => undefined,
      style: canvas3d.style,
      width: MODEL_CANVAS_SIZE_PX,
    },
    sparks,
    stick,
    tip,
    viewport,
    world,
  };
  return { body, canvas3d, rig, sparks, stick, tip, world };
}

function makeSnapshot(overrides: Partial<PogoSnapshot> = {}): PogoSnapshot {
  return {
    body: { angleRad: 0.32, x: 1400, y: 1000 },
    boostLaunchCount: 0,
    boostReady: false,
    boostSpark: null,
    fixedStepHz: 120,
    grounded: true,
    ouch: false,
    physicsStepCount: 0,
    reachedGoal: false,
    resetCount: 0,
    respawns: 0,
    tip: { angleRad: 0.32, x: 1380, y: 1240 },
    ...overrides,
  };
}

function expectedTransforms(snapshot: PogoSnapshot) {
  const body = snapshot.body;
  const tip = snapshot.tip;
  const stickLength = Math.hypot(tip.x - body.x, tip.y - body.y);
  const bodyX = (body.x - BODY_WIDTH / 2).toFixed(2);
  const bodyY = (body.y - BODY_HEIGHT / 2).toFixed(2);
  const angle = body.angleRad.toFixed(4);
  return {
    body: `translate3d(${bodyX}px, ${bodyY}px, 0) rotate(${angle}rad)`,
    canvas3d: `translate3d(${(tip.x - MODEL_CANVAS_SIZE_PX / 2).toFixed(2)}px, ${(tip.y - MODEL_CANVAS_SIZE_PX / 2).toFixed(2)}px, 0)`,
    sparks: `translate3d(${bodyX}px, ${bodyY}px, 0)`,
    stick: `translate3d(${(body.x - STICK_WIDTH / 2).toFixed(2)}px, ${body.y.toFixed(2)}px, 0) rotate(${angle}rad)`,
    stickBlockSize: `${stickLength.toFixed(2)}px`,
    tip: `translate3d(${(tip.x - TIP_SIZE / 2).toFixed(2)}px, ${(tip.y - TIP_SIZE / 2).toFixed(2)}px, 0)`,
  };
}

function expectedCameraFrame(
  snapshot: PogoSnapshot,
  keys: ReadonlySet<string>,
  dtSec: number,
) {
  const body = snapshot.body;
  const tip = snapshot.tip;
  const stickLength = Math.hypot(tip.x - body.x, tip.y - body.y);
  const stickLengthSafe = stickLength || 1;
  const targetDistanceFromBody = Math.max(
    0,
    stickLength - AIR_ROTATION_CENTER_FROM_TIP_PX,
  );
  return {
    coarsePointer: false,
    dtSec,
    panDirectionX: cameraPanDirectionX(keys),
    panDirectionY: cameraPanDirectionY(keys),
    resetCount: snapshot.resetCount,
    targetX:
      body.x + ((tip.x - body.x) / stickLengthSafe) * targetDistanceFromBody,
    targetY:
      body.y + ((tip.y - body.y) / stickLengthSafe) * targetDistanceFromBody,
    viewportHeight: 720,
    viewportWidth: 1280,
  };
}

describe("pogo-transforms ビューポート指標キャッシュ", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ビューポートサイズは生成時と ResizeObserver の通知時だけ読み取る", () => {
    const resizeCallbacks: Array<() => void> = [];
    const observedTargets: Array<unknown> = [];
    const disconnect = vi.fn();
    function ResizeObserverStub(callback: () => void) {
      resizeCallbacks.push(callback);
      return {
        disconnect,
        observe: (target: unknown) => {
          observedTargets.push(target);
        },
      };
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);

    const viewport = createViewportStub(800, 600);
    const metrics = createViewportMetrics(viewport.element);

    expect(viewport.reads()).toBe(2);
    expect(observedTargets).toEqual([viewport.element]);
    expect(metrics.getWidth()).toBe(800);
    expect(metrics.getHeight()).toBe(600);

    viewport.resize(1024, 768);
    expect(metrics.getWidth()).toBe(800);
    expect(metrics.getHeight()).toBe(600);
    expect(viewport.reads()).toBe(2);

    resizeCallbacks[0]!();
    expect(metrics.getWidth()).toBe(1024);
    expect(metrics.getHeight()).toBe(768);
    expect(viewport.reads()).toBe(4);

    metrics.dispose();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("media query の change で coarse pointer の判定を更新し dispose で解除する", () => {
    const mediaListeners: Array<() => void> = [];
    let mediaMatches = false;
    const mediaQuery = {
      addEventListener: (_type: string, listener: () => void) => {
        mediaListeners.push(listener);
      },
      get matches() {
        return mediaMatches;
      },
      removeEventListener: (_type: string, listener: () => void) => {
        const index = mediaListeners.indexOf(listener);
        if (index >= 0) {
          mediaListeners.splice(index, 1);
        }
      },
    };
    vi.stubGlobal("matchMedia", () => mediaQuery);

    const viewport = createViewportStub(800, 600);
    const metrics = createViewportMetrics(viewport.element);
    expect(metrics.isCoarsePointer()).toBe(false);

    mediaMatches = true;
    mediaListeners[0]!();
    expect(metrics.isCoarsePointer()).toBe(true);

    mediaMatches = false;
    mediaListeners[0]!();
    expect(metrics.isCoarsePointer()).toBe(false);

    metrics.dispose();
    expect(mediaListeners).toEqual([]);
  });
});

describe("pogo-transforms 変換適用", () => {
  it("キャッシュ後も transform とカメラ計算が毎フレーム一致する", () => {
    const viewport = createViewportStub(1280, 720);
    const { body, canvas3d, rig, sparks, stick, tip, world } = createRig(
      viewport.element,
    );
    const metrics = createViewportMetrics(viewport.element);
    const apply = createPogoTransformApplier(rig, metrics);
    const camera = createCameraState(SPAWN);
    const referenceCamera = createCameraState(SPAWN);
    const frames = [
      { dtSec: 1 / 60, keys: new Set<string>(), snapshot: makeSnapshot() },
      {
        dtSec: 1 / 60,
        keys: new Set(["ArrowRight"]),
        snapshot: makeSnapshot({
          body: { angleRad: -0.44, x: 1520, y: 980 },
          tip: { angleRad: -0.44, x: 1500, y: 1210 },
        }),
      },
      {
        dtSec: 0,
        keys: new Set(["ArrowRight"]),
        snapshot: makeSnapshot({
          body: { angleRad: -0.44, x: 1520, y: 980 },
          tip: { angleRad: -0.44, x: 1500, y: 1210 },
        }),
      },
      {
        dtSec: 1 / 30,
        keys: new Set(["ArrowUp", "ArrowLeft"]),
        snapshot: makeSnapshot({
          body: { angleRad: 1.02, x: 1680, y: 1300 },
          resetCount: 1,
          tip: { angleRad: 1.02, x: 1700, y: 1040 },
        }),
      },
      {
        dtSec: 1 / 120,
        keys: new Set<string>(),
        snapshot: makeSnapshot({
          body: { angleRad: 0.1, x: 2400, y: 700 },
          tip: { angleRad: 0.1, x: 2400, y: 960 },
        }),
      },
    ];

    for (const frame of frames) {
      apply(camera, frame.keys, frame.snapshot, frame.dtSec);
      const expected = expectedTransforms(frame.snapshot);
      expect(body.style.transform).toBe(expected.body);
      expect(stick.style.transform).toBe(expected.stick);
      expect(stick.style.blockSize).toBe(expected.stickBlockSize);
      expect(tip.style.transform).toBe(expected.tip);
      expect(canvas3d.style.transform).toBe(expected.canvas3d);
      expect(sparks.style.transform).toBe(expected.sparks);

      const view = updateCamera(
        referenceCamera,
        expectedCameraFrame(frame.snapshot, frame.keys, frame.dtSec),
      );
      expect(world.style.transform).toBe(
        `translate3d(${view.offsetX}px, ${view.offsetY}px, 0) scale(${view.zoom})`,
      );
      expect(camera).toEqual(referenceCamera);
    }
    expect(viewport.reads()).toBe(2);
    metrics.dispose();
  });

  it("値が変わらないフレームでは style を書き換えない", () => {
    const viewport = createViewportStub(800, 600);
    const { body, canvas3d, rig, sparks, stick, tip, world } = createRig(
      viewport.element,
    );
    const metrics = createViewportMetrics(viewport.element);
    const apply = createPogoTransformApplier(rig, metrics);
    const camera = createCameraState(SPAWN);
    const snapshot = makeSnapshot();
    const keys = new Set<string>();
    const stubs = [body, canvas3d, sparks, stick, tip, world];

    apply(camera, keys, snapshot, 0);
    const writesAfterFirstFrame = stubs.map((stub) => stub.writes.length);
    expect(writesAfterFirstFrame).toEqual([1, 1, 1, 2, 1, 1]);

    apply(camera, keys, snapshot, 0);
    expect(stubs.map((stub) => stub.writes.length)).toEqual(
      writesAfterFirstFrame,
    );

    apply(
      camera,
      keys,
      makeSnapshot({
        body: { angleRad: 0.32, x: 1412, y: 1000 },
        tip: { angleRad: 0.32, x: 1392, y: 1250 },
      }),
      0,
    );
    expect(stubs.map((stub) => stub.writes.length)).toEqual([2, 2, 2, 4, 2, 1]);
    metrics.dispose();
  });
});
