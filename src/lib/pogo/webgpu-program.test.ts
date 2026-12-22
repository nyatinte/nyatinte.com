import { describe, expect, it } from "vite-plus/test";
import { POGO_WGSL, writePogoUniforms } from "./webgpu-program";

describe("WebGPU シェーダーと uniform レイアウト", () => {
  it("WebGL の z 範囲を WebGPU の 0..1 に変換し乗算済みアルファを出力する", () => {
    expect(POGO_WGSL).toContain("clip.z * 0.5 + clip.w * 0.5");
    expect(POGO_WGSL).toContain(
      "return vec4<f32>(srgb * u.baseColor.a, u.baseColor.a)",
    );
  });

  it("mvp・法線行列・色・ティント・メタリックを WGSL の uniform 配列へ詰める", () => {
    const target = new Float32Array(44);
    const mvp = Float32Array.from({ length: 16 }, (_, i) => i + 1);
    const normalMat = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    writePogoUniforms(target, {
      baseColor: [0.2, 0.4, 0.6, 0.8],
      metallic: 0.25,
      mvp,
      normalMat,
      tint: [0.1, 0.2, 0.3],
      tintMix: 0.7,
    });

    expect(Array.from(target.slice(0, 16))).toEqual(Array.from(mvp));
    expect(Array.from(target.slice(16, 32))).toEqual([
      1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0, 0, 0, 0, 1,
    ]);
    [0.2, 0.4, 0.6, 0.8, 0.1, 0.2, 0.3, 0.7].forEach((value, index) => {
      expect(target[32 + index]).toBeCloseTo(value, 6);
    });
    expect(Array.from(target.slice(40, 44))).toEqual([0.25, 0, 0, 0]);
  });
});
