import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createCameraState, updateCamera } from "./camera";
import { AIR_ROTATION_CENTER_FROM_TIP_PX, CAMERA_ZOOM } from "./constants";
import {
  createPogoTransformApplier,
  createViewportMetrics,
  formatCanvas3dTransform,
  type PogoRigElements,
  type ViewportMetrics,
} from "./pogo-transforms";
import type { PogoSnapshot } from "./simulate-types";
import {
  BODY_HEIGHT,
  BODY_WIDTH,
  SPAWN,
  STICK_WIDTH,
  TIP_SIZE,
} from "./stage-layout";

type RecordingElement = {
  readonly style: { blockSize: string; transform: string };
  readonly writes: Array<string>;
};

function createRecordingElement(): RecordingElement {
  const writes: Array<string> = [];
  let blockSize = "";
  let transform = "";
  return {
    style: {
      get blockSize(): string {
        return blockSize;
      },
      set blockSize(value: string) {
        blockSize = value;
        writes.push(`blockSize:${value}`);
      },
      get transform(): string {
        return transform;
      },
      set transform(value: string) {
        transform = value;
        writes.push(`transform:${value}`);
      },
    },
    writes,
  };
}

function createRig(metrics: ViewportMetrics) {
  const body = createRecordingElement();
  const canvas3d = {
    ...createRecordingElement(),
    addEventListener: (): void => undefined,
    getContext: () => null,
    height: 180,
    removeEventListener: (): void => undefined,
    width: 180,
  };
  const sparks = createRecordingElement();
  const stick = createRecordingElement();
  const tip = createRecordingElement();
  const world = createRecordingElement();
  const rig = {
    body,
    canvas3d,
    sparks,
    stick,
    tip,
    viewport: metrics,
    world,
  } satisfies PogoRigElements;
  return { body, canvas3d, rig, sparks, stick, tip, world };
}

function makeSnapshot(overrides: Partial<PogoSnapshot> = {}): PogoSnapshot {
  return {
    body: { angleRad: 0, x: 300, y: 2000 },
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
    tip: { angleRad: 0, x: 300, y: 2046 },
    ...overrides,
  };
}

const desktopMetrics: ViewportMetrics = {
  coarsePointer: false,
  viewportHeight: 600,
  viewportWidth: 800,
};

describe("2D レイヤーの transform 文字列", () => {
  it("スナップショットの座標と角度から各レイヤーの transform を組み立てる", () => {
    const { body, canvas3d, rig, sparks, stick, tip, world } =
      createRig(desktopMetrics);
    const applier = createPogoTransformApplier(rig);
    const snapshot = makeSnapshot({
      body: { angleRad: 0.5, x: 300, y: 2000 },
      tip: { angleRad: 0.5, x: 320, y: 2043 },
    });

    applier.apply(createCameraState(SPAWN), new Set(), snapshot, 1 / 60);

    expect(body.style.transform).toBe(
      "translate3d(291.00px, 1978.00px, 0) rotate(0.5000rad)",
    );
    expect(stick.style.transform).toBe(
      "translate3d(297.00px, 2000.00px, 0) rotate(0.5000rad)",
    );
    expect(sparks.style.transform).toBe("translate3d(291.00px, 1978.00px, 0)");
    expect(tip.style.transform).toBe("translate3d(315.00px, 2038.00px, 0)");
    expect(stick.style.blockSize).toBe("47.42px");
    expect(canvas3d.style.transform).toBe(
      formatCanvas3dTransform(snapshot.tip),
    );
    expect(canvas3d.style.transform).toBe(
      "translate3d(230.00px, 1953.00px, 0)",
    );
    expect(world.style.transform).toMatch(/^translate3d\(/u);
  });

  it("角度 0 のとき本体とスティックとスパークの基準位置が一致する", () => {
    const { body, rig, sparks, stick, tip } = createRig(desktopMetrics);
    const applier = createPogoTransformApplier(rig);
    applier.apply(createCameraState(SPAWN), new Set(), makeSnapshot(), 1 / 60);

    expect(body.style.transform).toBe(
      "translate3d(291.00px, 1978.00px, 0) rotate(0.0000rad)",
    );
    expect(stick.style.transform).toBe(
      "translate3d(297.00px, 2000.00px, 0) rotate(0.0000rad)",
    );
    expect(tip.style.transform).toBe("translate3d(295.00px, 2041.00px, 0)");
    expect(sparks.style.transform).toBe("translate3d(291.00px, 1978.00px, 0)");
    expect(stick.style.blockSize).toBe("46.00px");
    expect(BODY_WIDTH).toBe(18);
    expect(BODY_HEIGHT).toBe(44);
    expect(STICK_WIDTH).toBe(6);
    expect(TIP_SIZE).toBe(10);
  });
});

describe("カメラ計算", () => {
  it("キャッシュしたビューポート寸法とキー入力から updateCamera と同じ結果を書く", () => {
    const { rig, world } = createRig(desktopMetrics);
    const applier = createPogoTransformApplier(rig);
    const camera = createCameraState(SPAWN);
    const snapshot = makeSnapshot();
    const dtSec = 1 / 60;

    applier.apply(camera, new Set(["ArrowRight", "KeyW"]), snapshot, dtSec);

    const stickLength = Math.hypot(
      snapshot.tip.x - snapshot.body.x,
      snapshot.tip.y - snapshot.body.y,
    );
    const distance = Math.max(0, stickLength - AIR_ROTATION_CENTER_FROM_TIP_PX);
    const expected = updateCamera(createCameraState(SPAWN), {
      coarsePointer: false,
      dtSec,
      panDirectionX: 1,
      panDirectionY: -1,
      resetCount: snapshot.resetCount,
      targetX:
        snapshot.body.x +
        ((snapshot.tip.x - snapshot.body.x) / stickLength) * distance,
      targetY:
        snapshot.body.y +
        ((snapshot.tip.y - snapshot.body.y) / stickLength) * distance,
      viewportHeight: desktopMetrics.viewportHeight,
      viewportWidth: desktopMetrics.viewportWidth,
    });

    expect(world.style.transform).toBe(
      `translate3d(${expected.offsetX}px, ${expected.offsetY}px, 0) scale(${CAMERA_ZOOM})`,
    );
    expect(world.style.transform).toBe(
      "translate3d(16px, -2214px, 0) scale(1.25)",
    );
  });

  it("粗いポインタでは下端の余白を引いた高さでカメラを計算する", () => {
    const { rig, world } = createRig({
      coarsePointer: true,
      viewportHeight: 600,
      viewportWidth: 800,
    });
    const applier = createPogoTransformApplier(rig);

    applier.apply(createCameraState(SPAWN), new Set(), makeSnapshot(), 1 / 60);

    expect(world.style.transform).toBe(
      "translate3d(25px, -2234px, 0) scale(1.25)",
    );
  });

  it("キャッシュした寸法が変わると次のフレームから新しい寸法で計算する", () => {
    const metrics = {
      coarsePointer: false,
      viewportHeight: 600,
      viewportWidth: 800,
    };
    const { rig, world } = createRig(metrics);
    const applier = createPogoTransformApplier(rig);
    const camera = createCameraState(SPAWN);

    applier.apply(camera, new Set(), makeSnapshot(), 1 / 60);
    expect(world.style.transform).toBe(
      "translate3d(25px, -2222px, 0) scale(1.25)",
    );

    metrics.viewportWidth = 1000;
    applier.apply(camera, new Set(), makeSnapshot(), 1 / 60);
    expect(world.style.transform).toBe(
      "translate3d(125px, -2222px, 0) scale(1.25)",
    );
  });
});

describe("transform の書き込みキャッシュ", () => {
  it("同じ内容のフレームでは DOM を書き換えない", () => {
    const { body, canvas3d, rig, sparks, stick, tip, world } =
      createRig(desktopMetrics);
    const applier = createPogoTransformApplier(rig);
    const camera = createCameraState(SPAWN);
    const snapshot = makeSnapshot();

    applier.apply(camera, new Set(), snapshot, 1 / 60);
    const firstWrites = [
      body.writes.length,
      canvas3d.writes.length,
      sparks.writes.length,
      stick.writes.length,
      tip.writes.length,
      world.writes.length,
    ];

    applier.apply(camera, new Set(), snapshot, 1 / 60);

    expect([
      body.writes.length,
      canvas3d.writes.length,
      sparks.writes.length,
      stick.writes.length,
      tip.writes.length,
      world.writes.length,
    ]).toEqual(firstWrites);
  });

  it("スティック長が変わったフレームだけ blockSize を書き換える", () => {
    const { rig, stick } = createRig(desktopMetrics);
    const applier = createPogoTransformApplier(rig);
    const camera = createCameraState(SPAWN);

    applier.apply(camera, new Set(), makeSnapshot(), 1 / 60);
    expect(stick.writes).toContain("blockSize:46.00px");

    const compressed = makeSnapshot({ tip: { angleRad: 0, x: 300, y: 2038 } });
    applier.apply(camera, new Set(), compressed, 1 / 60);
    expect(stick.style.blockSize).toBe("38.00px");

    const blockSizeWrites = stick.writes.filter((write) =>
      write.startsWith("blockSize:"),
    );
    applier.apply(camera, new Set(), compressed, 1 / 60);
    expect(
      stick.writes.filter((write) => write.startsWith("blockSize:")),
    ).toEqual(blockSizeWrites);
  });
});

describe("ビューポート寸法のキャッシュ", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ResizeObserver と media query の変更だけをキャッシュに反映する", () => {
    const viewport = { clientHeight: 600, clientWidth: 800 };
    const listeners: Array<(event: MediaQueryListEvent) => void> = [];
    const query = {
      addEventListener: (
        _type: string,
        listener: (event: MediaQueryListEvent) => void,
      ): void => {
        listeners.push(listener);
      },
      matches: false,
      removeEventListener: (
        _type: string,
        listener: (event: MediaQueryListEvent) => void,
      ): void => {
        const index = listeners.indexOf(listener);
        if (index >= 0) {
          listeners.splice(index, 1);
        }
      },
    };
    const resizeCallbacks: Array<() => void> = [];
    let disconnected = false;
    let observed = false;
    function ResizeObserverStub(callback: () => void) {
      resizeCallbacks.push(callback);
      return {
        disconnect: (): void => {
          disconnected = true;
        },
        observe: (): void => {
          observed = true;
        },
      };
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    vi.stubGlobal("window", { matchMedia: () => query });

    const binding = createViewportMetrics(viewport as Element);

    expect(observed).toBe(true);
    expect(binding.metrics).toEqual({
      coarsePointer: false,
      viewportHeight: 600,
      viewportWidth: 800,
    });

    viewport.clientWidth = 1000;
    viewport.clientHeight = 700;
    for (const callback of resizeCallbacks) {
      callback();
    }
    expect(binding.metrics).toEqual({
      coarsePointer: false,
      viewportHeight: 700,
      viewportWidth: 1000,
    });

    for (const listener of listeners) {
      listener({ matches: true } as MediaQueryListEvent);
    }
    expect(binding.metrics.coarsePointer).toBe(true);

    binding.dispose();
    expect(disconnected).toBe(true);
    expect(listeners).toHaveLength(0);
  });
});
