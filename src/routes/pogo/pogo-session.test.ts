import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { PogoRenderer3D } from "../../lib/pogo/renderer-3d";
import type { PogoSimulation } from "../../lib/pogo/simulate-types";

const mockCreatePogoSimulation = vi.fn();
const mockMountPogoRenderer3D = vi.fn();

vi.mock("../../lib/pogo/simulate", () => ({
  createPogoSimulation: mockCreatePogoSimulation,
}));

vi.mock("../../lib/pogo/renderer-3d", () => ({
  mountPogoRenderer3D: mockMountPogoRenderer3D,
}));

import { startPogoSession, type PogoSessionCallbacks } from "./pogo-session";
import type { PogoRigElements } from "./pogo-transforms";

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

describe("pogo-session ライフサイクル", () => {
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

  it("dispose するとビューポート指標の監視を解除する", () => {
    const disconnect = vi.fn();
    function ResizeObserverStub() {
      return { disconnect, observe: vi.fn() };
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);

    const dispose = startPogoSession(createRigStub(), createCallbacks());
    expect(disconnect).not.toHaveBeenCalled();

    dispose();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
