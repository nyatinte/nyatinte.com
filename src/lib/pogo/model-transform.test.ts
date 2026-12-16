import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  MODEL_CANVAS_SIZE_PX,
  MODEL_MAX_COMPRESSION_OFFSET,
  TIP_RADIUS,
} from "./constants";
import { parseGlb } from "./glb-parser";
import {
  computeModelScale,
  computeTipAnchorModel,
  projectModelPointToStage,
} from "./model-transform";

const model = parseGlb(
  readFileSync(new URL("../../../static/pogo/pogo-model.glb", import.meta.url)),
);
const canvasHalfPx = MODEL_CANVAS_SIZE_PX / 2;

describe("3D モデル座標変換と PogoTip 整列", () => {
  it("全角度・全位置で PogoTip が物理 (tipX, tipY) に 1px 以内で一致し接地底面も一致する", () => {
    const tipNode = model.nodes.find((node) => node.name === "PogoTip")!;
    const tipAnchorModel = computeTipAnchorModel(model);
    const localCenter: readonly [number, number, number] = [
      tipAnchorModel[0] - tipNode.offset[0],
      tipAnchorModel[1] - tipNode.offset[1],
      tipAnchorModel[2] - tipNode.offset[2],
    ];
    const localBottom: readonly [number, number, number] = [
      model.tipAnchor[0] - tipNode.offset[0],
      model.tipAnchor[1] - tipNode.offset[1],
      model.tipAnchor[2] - tipNode.offset[2],
    ];

    const angles = [-Math.PI, -1.1, -0.35, 0, 0.6, Math.PI / 2, Math.PI];
    const positions = [
      [300, 2475],
      [1820.5, 1930.25],
      [5300, 675],
    ] as const;

    for (const [tipX, tipY] of positions) {
      for (const angleRad of angles) {
        const pose = {
          angleRad,
          boostReady: false,
          compressionRatio: 0,
          ouch: false,
          tipX,
          tipY,
        };
        const [sx, sy] = projectModelPointToStage(
          model,
          localCenter,
          "tip",
          tipNode.offset,
          pose,
          canvasHalfPx,
        );
        expect(Math.hypot(sx - tipX, sy - tipY)).toBeLessThanOrEqual(1);

        const [bx, by] = projectModelPointToStage(
          model,
          localBottom,
          "tip",
          tipNode.offset,
          pose,
          canvasHalfPx,
        );
        const expectedBottomX = tipX - Math.sin(angleRad) * TIP_RADIUS;
        const expectedBottomY = tipY + Math.cos(angleRad) * TIP_RADIUS;
        expect(
          Math.hypot(bx - expectedBottomX, by - expectedBottomY),
        ).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it("UpperRig 圧縮は上側だけを指定量沈み込ませ PogoTip 位置を変えない", () => {
    const tipNode = model.nodes.find((node) => node.name === "PogoTip")!;
    const bodyNode = model.nodes.find((node) => node.name === "PenguinBody")!;
    const tipAnchorModel = computeTipAnchorModel(model);
    const localTipCenter: readonly [number, number, number] = [
      tipAnchorModel[0] - tipNode.offset[0],
      tipAnchorModel[1] - tipNode.offset[1],
      tipAnchorModel[2] - tipNode.offset[2],
    ];
    const bodyOrigin: readonly [number, number, number] = [0, 0, 0];
    const scale = computeModelScale(model);

    const restPose = {
      angleRad: 0.25,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 500,
      tipY: 900,
    };
    const compressedPose = { ...restPose, compressionRatio: 1 };

    const tipRest = projectModelPointToStage(
      model,
      localTipCenter,
      "tip",
      tipNode.offset,
      restPose,
      canvasHalfPx,
    );
    const tipComp = projectModelPointToStage(
      model,
      localTipCenter,
      "tip",
      tipNode.offset,
      compressedPose,
      canvasHalfPx,
    );
    expect(
      Math.hypot(tipComp[0] - tipRest[0], tipComp[1] - tipRest[1]),
    ).toBeLessThanOrEqual(0.001);

    const bodyRest = projectModelPointToStage(
      model,
      bodyOrigin,
      "upper",
      bodyNode.offset,
      restPose,
      canvasHalfPx,
    );
    const bodyComp = projectModelPointToStage(
      model,
      bodyOrigin,
      "upper",
      bodyNode.offset,
      compressedPose,
      canvasHalfPx,
    );
    const shiftX = bodyComp[0] - bodyRest[0];
    const shiftY = bodyComp[1] - bodyRest[1];
    const expectedShiftPx = MODEL_MAX_COMPRESSION_OFFSET * scale;
    expect(Math.hypot(shiftX, shiftY)).toBeCloseTo(expectedShiftPx, 2);
    expect(shiftX).toBeLessThan(0);
    expect(shiftY).toBeGreaterThan(0);
  });

  it("横向きヨーでくちばし (+Z) が右向き (+X) に投影される", () => {
    const headNode = model.nodes.find((node) => node.name === "HeadGroup")!;
    const beakZ = 0.277;
    const pose = {
      angleRad: 0,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 300,
      tipY: 2000,
    };
    const [beakX] = projectModelPointToStage(
      model,
      [0, 0.8, beakZ],
      "upper",
      headNode.offset,
      pose,
      canvasHalfPx,
    );
    const [tailX] = projectModelPointToStage(
      model,
      [0, 0.8, -0.3],
      "upper",
      headNode.offset,
      pose,
      canvasHalfPx,
    );
    expect(beakX).toBeGreaterThan(pose.tipX);
    expect(tailX).toBeLessThan(pose.tipX);
  });
});
