import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { createCameraState } from "../../lib/pogo/camera";
import {
  AIR_ROTATION_CENTER_FROM_TIP_PX,
  CAMERA_ZOOM,
  TIP_RADIUS,
} from "../../lib/pogo/constants";
import type { PogoRenderer3D } from "../../lib/pogo/renderer-3d";
import type {
  PogoSimulation,
  PogoSnapshot,
} from "../../lib/pogo/simulate-types";

const mockCreatePogoSimulation = vi.fn();
const mockMountPogoRenderer3D = vi.fn();

vi.mock("../../lib/pogo/simulate", () => ({
  createPogoSimulation: mockCreatePogoSimulation,
}));

vi.mock("../../lib/pogo/renderer-3d", () => ({
  mountPogoRenderer3D: mockMountPogoRenderer3D,
}));

import { startPogoSession, type PogoSessionCallbacks } from "./pogo-session";
import {
  applyTransforms,
  formatCanvas3dTransform,
  type PogoRigElements,
} from "./pogo-transforms";
import { SPAWN } from "./stage-layout";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, reject, resolve };
}

function makeEl() {
  return {
    clientHeight: 600,
    clientWidth: 800,
    style: { blockSize: "", transform: "" },
  };
}

function makeCanvasEl() {
  return {
    addEventListener: vi.fn(),
    getContext: () => null,
    height: 180,
    removeEventListener: vi.fn(),
    style: { transform: "" },
    width: 180,
  };
}

function createRigStub(): PogoRigElements {
  return {
    body: makeEl(),
    canvas3d: makeCanvasEl(),
    sparks: makeEl(),
    stick: makeEl(),
    tip: makeEl(),
    viewport: makeEl(),
    world: makeEl(),
  };
}

function createCallbacks(
  overrides: Partial<PogoSessionCallbacks> = {},
): PogoSessionCallbacks {
  return {
    getInput: () => ({ jump: false, left: false, right: false }),
    getPressedKeys: () => new Set(),
    getTuneOverrides: () => ({}),
    onFrame: vi.fn(),
    onLoadFailed: vi.fn(),
    onReady: vi.fn(),
    onRender3dState: vi.fn(),
    ...overrides,
  };
}

async function flushMicrotasks(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("pogo-session ライフサイクルと3D初期配置", () => {
  const originalRaf = globalThis.requestAnimationFrame;
  const originalCaf = globalThis.cancelAnimationFrame;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.requestAnimationFrame = vi.fn(() => 1);
    globalThis.cancelAnimationFrame = vi.fn();
  });

  afterEach(() => {
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCaf;
    vi.unstubAllGlobals();
  });

  it("dispose 後に物理読み込みが失敗しても onLoadFailed を呼ばない", async () => {
    const simDeferred = deferred<PogoSimulation>();
    const renderDeferred = deferred<PogoRenderer3D | null>();
    mockCreatePogoSimulation.mockReturnValueOnce(simDeferred.promise);
    mockMountPogoRenderer3D.mockReturnValueOnce(renderDeferred.promise);

    const callbacks = createCallbacks();
    const dispose = startPogoSession(createRigStub(), callbacks);
    dispose();

    simDeferred.reject(new Error("wasm failed"));
    renderDeferred.resolve(null);
    await flushMicrotasks();

    expect(callbacks.onLoadFailed).not.toHaveBeenCalled();
  });

  it("マウント中に物理読み込みが失敗した場合は onLoadFailed を呼ぶ", async () => {
    const simDeferred = deferred<PogoSimulation>();
    const renderDeferred = deferred<PogoRenderer3D | null>();
    mockCreatePogoSimulation.mockReturnValueOnce(simDeferred.promise);
    mockMountPogoRenderer3D.mockReturnValueOnce(renderDeferred.promise);

    const callbacks = createCallbacks();
    const dispose = startPogoSession(createRigStub(), callbacks);

    simDeferred.reject(new Error("wasm failed"));
    renderDeferred.resolve(null);
    await flushMicrotasks();

    expect(callbacks.onLoadFailed).toHaveBeenCalledTimes(1);
    dispose();
  });

  it("onRender3dState(true) の前に canvas3d を SPAWN 先端位置へ配置する", async () => {
    const simDeferred = deferred<PogoSimulation>();
    const renderDeferred = deferred<PogoRenderer3D | null>();
    mockCreatePogoSimulation.mockReturnValueOnce(simDeferred.promise);
    mockMountPogoRenderer3D.mockReturnValueOnce(renderDeferred.promise);

    const rig = createRigStub();
    let transformAtEnable = "";
    const callbacks = createCallbacks({
      onRender3dState: vi.fn((active: boolean) => {
        if (active) {
          transformAtEnable = rig.canvas3d!.style.transform;
        }
      }),
    });

    const dispose = startPogoSession(rig, callbacks);
    renderDeferred.resolve({
      backend: "webgl",
      destroy: vi.fn(),
      isLost: () => false,
      render: vi.fn(),
      renderSnapshot: vi.fn(),
    });
    await flushMicrotasks();

    const expected = formatCanvas3dTransform({
      x: SPAWN.x,
      y: SPAWN.y - TIP_RADIUS,
    });
    expect(transformAtEnable).toBe(expected);

    const snapshot: PogoSnapshot = {
      body: { angleRad: 0, x: SPAWN.x, y: SPAWN.y - 51 },
      boostLaunchCount: 0,
      boostReady: false,
      boostSpark: null,
      fixedStepHz: 120,
      grounded: false,
      ouch: false,
      physicsStepCount: 0,
      reachedGoal: false,
      resetCount: 0,
      respawns: 0,
      tip: { angleRad: 0, x: SPAWN.x, y: SPAWN.y - TIP_RADIUS },
    };
    simDeferred.resolve({
      destroy: vi.fn(),
      getTerrainPolylines: () => [],
      respawn: vi.fn(),
      setTune: vi.fn(),
      spawn: SPAWN,
      step: () => snapshot,
    });
    await flushMicrotasks();
    dispose();
  });

  it("applies default camera zoom and zoomed centering transform to world element", () => {
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    const rig = createRigStub();
    const bodyPos = { angleRad: 0, x: SPAWN.x, y: SPAWN.y - 51 };
    const camera = createCameraState(bodyPos);
    const snapshot: PogoSnapshot = {
      body: bodyPos,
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
      tip: { angleRad: 0, x: SPAWN.x, y: SPAWN.y - TIP_RADIUS },
    };

    applyTransforms(rig, camera, new Set(), snapshot, 0);

    const tip = snapshot.tip;
    const stickLength = Math.hypot(tip.x - bodyPos.x, tip.y - bodyPos.y);
    const targetDistance = stickLength - AIR_ROTATION_CENTER_FROM_TIP_PX;
    const targetX =
      bodyPos.x + ((tip.x - bodyPos.x) / stickLength) * targetDistance;
    const targetY =
      bodyPos.y + ((tip.y - bodyPos.y) / stickLength) * targetDistance;
    const expectedOffsetX = Math.round(
      rig.viewport.clientWidth / 2 - targetX * CAMERA_ZOOM,
    );
    const expectedOffsetY = Math.round(
      rig.viewport.clientHeight / 2 - targetY * CAMERA_ZOOM,
    );
    expect(rig.world.style.transform).toBe(
      `translate3d(${expectedOffsetX}px, ${expectedOffsetY}px, 0) scale(${CAMERA_ZOOM})`,
    );
  });
});
