import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import { parseGlb } from "./glb-parser";
import {
  createPogoRenderer3D,
  mountPogoRenderer3D,
  type Canvas3DTarget,
  type GlLike,
} from "./renderer-3d";
import { FRAGMENT_SHADER } from "./webgl-program";

const glbBytes = readFileSync(
  new URL("../../../static/pogo/pogo-model.glb", import.meta.url),
);
const model = parseGlb(glbBytes);

function createCanvasStub(
  getContextImpl: () => GlLike | null,
): Canvas3DTarget & {
  dispatch(type: string, event: Event): void;
} {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  return {
    addEventListener(type: string, listener: (event: Event) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    dispatch(type: string, event: Event) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
    getContext: getContextImpl,
    height: 180,
    removeEventListener(type: string, listener: (event: Event) => void) {
      listeners.get(type)?.delete(listener);
    },
    width: 180,
  };
}

function createFakeGl() {
  const enabled: Array<number> = [];
  const disabled: Array<number> = [];
  let drawCalls = 0;

  const gl: GlLike = {
    ARRAY_BUFFER: 34_962,
    COLOR_BUFFER_BIT: 16_384,
    COMPILE_STATUS: 35_713,
    CULL_FACE: 2884,
    DEPTH_BUFFER_BIT: 256,
    DEPTH_TEST: 2929,
    ELEMENT_ARRAY_BUFFER: 34_963,
    FLOAT: 5126,
    FRAGMENT_SHADER: 35_632,
    LEQUAL: 515,
    LINK_STATUS: 35_714,
    STATIC_DRAW: 35_044,
    TRIANGLES: 4,
    UNSIGNED_INT: 5125,
    UNSIGNED_SHORT: 5123,
    VERTEX_SHADER: 35_633,
    attachShader: vi.fn(),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    clear: vi.fn(),
    clearColor: vi.fn(),
    compileShader: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    createProgram: vi.fn(() => ({})),
    createShader: vi.fn(() => ({})),
    deleteBuffer: vi.fn(),
    deleteProgram: vi.fn(),
    deleteShader: vi.fn(),
    depthFunc: vi.fn(),
    disable: vi.fn((cap: number) => {
      disabled.push(cap);
    }),
    drawElements: vi.fn(() => {
      drawCalls += 1;
    }),
    enable: vi.fn((cap: number) => {
      enabled.push(cap);
    }),
    enableVertexAttribArray: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    getProgramParameter: vi.fn(() => true),
    getShaderParameter: vi.fn(() => true),
    getUniformLocation: vi.fn(() => ({})),
    isContextLost: vi.fn(() => false),
    linkProgram: vi.fn(),
    shaderSource: vi.fn(),
    uniform1f: vi.fn(),
    uniform3fv: vi.fn(),
    uniform4fv: vi.fn(),
    uniformMatrix3fv: vi.fn(),
    uniformMatrix4fv: vi.fn(),
    useProgram: vi.fn(),
    vertexAttribPointer: vi.fn(),
    viewport: vi.fn(),
  };

  return {
    disabled,
    enabled,
    getDrawCalls: () => drawCalls,
    gl,
  };
}

describe("3D WebGL レンダラーとフォールバック", () => {
  it("WebGL コンテキストを取得できない場合は null を返し例外を出さない", async () => {
    const canvas = createCanvasStub(() => null);
    expect(createPogoRenderer3D(canvas, model)).toBeNull();

    const fetchImpl: typeof fetch = vi.fn(
      async () => new Response(glbBytes, { status: 200 }),
    );
    const mounted = await mountPogoRenderer3D(canvas, { fetchImpl });
    expect(mounted).toBeNull();
  });

  it("WebGPU が使えない環境では WebGL バックエンドへフォールバックする", async () => {
    const fake = createFakeGl();
    const canvas = createCanvasStub(() => fake.gl);
    const fetchImpl: typeof fetch = vi.fn(
      async () => new Response(glbBytes, { status: 200 }),
    );
    const mounted = await mountPogoRenderer3D(canvas, { fetchImpl });
    expect(mounted?.backend).toBe("webgl");
    mounted?.destroy();
  });

  it("GLB の取得失敗時は null を返して 2D フォールバックへ委ねる", async () => {
    const fake = createFakeGl();
    const canvas = createCanvasStub(() => fake.gl);
    const notFoundFetch: typeof fetch = vi.fn(
      async () => new Response(null, { status: 404 }),
    );
    const failedResponse = await mountPogoRenderer3D(canvas, {
      fetchImpl: notFoundFetch,
    });
    expect(failedResponse).toBeNull();

    const rejectedFetch: typeof fetch = vi.fn(async () => {
      throw new Error("network error");
    });
    const rejected = await mountPogoRenderer3D(canvas, {
      fetchImpl: rejectedFetch,
    });
    expect(rejected).toBeNull();
  });

  it("描画時は DEPTH_TEST 有効・CULL_FACE 無効で全プリミティブを描画し webglcontextlost で停止する", () => {
    const fake = createFakeGl();
    const canvas = createCanvasStub(() => fake.gl);
    const onContextLost = vi.fn();
    const renderer = createPogoRenderer3D(canvas, model, { onContextLost });
    expect(renderer).not.toBeNull();

    renderer!.render({
      angleRad: 0,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 300,
      tipY: 2475,
    });

    const expectedPrimitives = model.nodes.reduce(
      (sum, node) => sum + node.primitives.length,
      0,
    );
    expect(fake.getDrawCalls()).toBe(expectedPrimitives);
    expect(fake.enabled).toContain(fake.gl.DEPTH_TEST);
    expect(fake.disabled).toContain(fake.gl.CULL_FACE);

    const lostEvent = new Event("webglcontextlost", { cancelable: true });
    const preventDefault = vi.spyOn(lostEvent, "preventDefault");
    canvas.dispatch("webglcontextlost", lostEvent);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onContextLost).toHaveBeenCalledTimes(1);
    expect(renderer!.isLost()).toBe(true);

    renderer!.render({
      angleRad: 0,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 300,
      tipY: 2475,
    });
    expect(fake.getDrawCalls()).toBe(expectedPrimitives);

    renderer!.destroy();
  });

  it("render() 時に gl.isContextLost() が true なら onContextLost を1回だけ呼び乗算済みアルファを出力する", () => {
    let contextLost = false;
    const fake = createFakeGl();
    fake.gl.isContextLost = vi.fn(() => contextLost);
    const canvas = createCanvasStub(() => fake.gl);
    const onContextLost = vi.fn();
    const renderer = createPogoRenderer3D(canvas, model, { onContextLost });
    expect(renderer).not.toBeNull();

    contextLost = true;
    renderer!.render({
      angleRad: 0,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 300,
      tipY: 2475,
    });

    expect(fake.getDrawCalls()).toBe(0);
    expect(renderer!.isLost()).toBe(true);
    expect(onContextLost).toHaveBeenCalledTimes(1);

    canvas.dispatch(
      "webglcontextlost",
      new Event("webglcontextlost", { cancelable: true }),
    );
    expect(onContextLost).toHaveBeenCalledTimes(1);
    expect(FRAGMENT_SHADER).toContain(
      "vec4(srgb * uBaseColor.a, uBaseColor.a)",
    );

    renderer!.destroy();
  });

  it("renders two-pass sparks on boost launch and expires them after lifetime", () => {
    const fake = createFakeGl();
    const canvas = createCanvasStub(() => fake.gl);
    const renderer = createPogoRenderer3D(canvas, model);
    expect(renderer).not.toBeNull();

    const expectedPrimitives = model.nodes.reduce(
      (sum, node) => sum + node.primitives.length,
      0,
    );

    renderer!.renderSnapshot(
      {
        body: { angleRad: 0, x: 300, y: 2429 },
        boostLaunchCount: 1,
        boostReady: false,
        boostSpark: { id: 1, x: 300, y: 2475 },
        fixedStepHz: 120,
        grounded: false,
        ouch: false,
        physicsStepCount: 1,
        reachedGoal: false,
        resetCount: 0,
        respawns: 0,
        tip: { angleRad: 0, x: 300, y: 2475 },
      },
      16,
    );
    expect(fake.getDrawCalls()).toBe(expectedPrimitives + 48);

    renderer!.renderSnapshot(
      {
        body: { angleRad: 0, x: 300, y: 2429 },
        boostLaunchCount: 1,
        boostReady: false,
        boostSpark: null,
        fixedStepHz: 120,
        grounded: false,
        ouch: false,
        physicsStepCount: 2,
        reachedGoal: false,
        resetCount: 0,
        respawns: 0,
        tip: { angleRad: 0, x: 300, y: 2475 },
      },
      400,
    );
    expect(fake.getDrawCalls()).toBe(expectedPrimitives * 2 + 48);

    renderer!.destroy();
  });
});
