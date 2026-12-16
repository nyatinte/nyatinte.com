import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { parseGlb } from "./glb-parser";

const glbBytes = readFileSync(
  new URL("../../../static/pogo/pogo-model.glb", import.meta.url),
);

describe("GLB パーサー", () => {
  it("pogo-model.glb の階層・役割・境界・16bitインデックスを読み取る", () => {
    const model = parseGlb(glbBytes);

    expect(model.nodes).toHaveLength(9);
    expect(model.materials).toHaveLength(8);
    expect(model.nodes.find((node) => node.name === "PogoTip")?.role).toBe(
      "tip",
    );
    expect(model.nodes.find((node) => node.name === "PogoSpring")?.role).toBe(
      "spring",
    );
    const upperNodes = model.nodes.filter((node) => node.role === "upper");
    expect(upperNodes.length).toBe(7);
    expect(model.upperRigBaseY).toBeCloseTo(0.34, 4);
    expect(model.ySpan).toBeGreaterThan(1.5);
    expect(model.ySpan).toBeLessThan(1.7);
    expect(model.tipAnchor[1]).toBeCloseTo(0, 4);
    expect(model.tipAnchor[2]).toBeCloseTo(0.1, 3);

    for (const node of model.nodes) {
      for (const prim of node.primitives) {
        expect(prim.indices).toBeInstanceOf(Uint16Array);
        expect(prim.positions.length).toBeGreaterThan(0);
        expect(prim.normals.length).toBe(prim.positions.length);
      }
    }
  });

  it("不正な GLB ヘッダを拒否する", () => {
    expect(() => parseGlb(new Uint8Array(8))).toThrow();
    const badMagic = new Uint8Array(32);
    expect(() => parseGlb(badMagic)).toThrow();
  });
});
