import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  MODEL_CANVAS_SIZE_PX,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TIP_RADIUS,
} from "./constants";
import { parseGlb } from "./glb-parser";
import {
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

    const angles = [-Math.PI, -0.35, 0.6, Math.PI / 2];
    const positions = [
      [300, 2475],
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

  it("描画モデルのペンギン本体が衝突ボックスに一致する", () => {
    const pose = {
      angleRad: 0,
      boostReady: false,
      compressionRatio: 0,
      ouch: false,
      tipX: 300,
      tipY: 2000,
    };

    let bodyMinX = Infinity;
    let bodyMaxX = -Infinity;
    let bodyMinY = Infinity;
    let bodyMaxY = -Infinity;
    let totalMinX = Infinity;
    let totalMaxX = -Infinity;

    for (const node of model.nodes) {
      const isPenguinBody = node.role === "upper" && node.name !== "PogoShaft";
      for (const prim of node.primitives) {
        const pos = prim.positions;
        for (let i = 0; i < pos.length; i += 3) {
          const [sx, sy] = projectModelPointToStage(
            model,
            [pos[i], pos[i + 1], pos[i + 2]],
            node.role,
            node.offset,
            pose,
            canvasHalfPx,
          );
          totalMinX = Math.min(totalMinX, sx);
          totalMaxX = Math.max(totalMaxX, sx);
          if (isPenguinBody) {
            bodyMinX = Math.min(bodyMinX, sx);
            bodyMaxX = Math.max(bodyMaxX, sx);
            bodyMinY = Math.min(bodyMinY, sy);
            bodyMaxY = Math.max(bodyMaxY, sy);
          }
        }
      }
    }

    const bodyWidth = bodyMaxX - bodyMinX;
    const bodyHeight = bodyMaxY - bodyMinY;
    const totalWidth = totalMaxX - totalMinX;

    expect(bodyWidth).toBeCloseTo(PLAYER_WIDTH, 1);
    expect(totalWidth).toBeLessThanOrEqual(PLAYER_WIDTH + 0.01);
    expect(bodyHeight).toBeCloseTo(PLAYER_HEIGHT, 1);
  });
});
