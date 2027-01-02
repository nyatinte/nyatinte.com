import {
  BODY_TO_TIP_PX,
  MAX_COMPRESSION_PX,
  MODEL_MAX_COMPRESSION_OFFSET,
  MODEL_YAW_RAD,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TIP_RADIUS,
} from "./constants";
import { clamp, type Pose } from "./coords";
import type {
  GlbMeshNode,
  GlbPartRole,
  ParsedGlbModel,
  Vec3,
} from "./glb-parser";

export type ModelRenderPose = {
  readonly angleRad: number;
  readonly boostReady: boolean;
  readonly compressionRatio: number;
  readonly ouch: boolean;
  readonly tipX: number;
  readonly tipY: number;
};

export type NodeMatrices = {
  readonly mvp: Float32Array;
  readonly normalMat: Float32Array;
};

export function computeCompressionRatio(body: Pose, tip: Pose): number {
  const distancePx = Math.hypot(tip.x - body.x, tip.y - body.y);
  return clamp((BODY_TO_TIP_PX - distancePx) / MAX_COMPRESSION_PX, 0, 1);
}

export function computeModelScale(model: ParsedGlbModel): number {
  return PLAYER_HEIGHT / model.bodySpanY;
}

export function computeModelScaleXZ(model: ParsedGlbModel): number {
  return Math.min(computeModelScale(model), PLAYER_WIDTH / model.xSpan);
}

export function computeTipAnchorModel(model: ParsedGlbModel): Vec3 {
  const scale = computeModelScale(model);
  return [
    model.tipAnchor[0],
    model.tipAnchor[1] + TIP_RADIUS / scale,
    model.tipAnchor[2],
  ];
}

export function nodeCompressionOffsetY(
  role: GlbPartRole,
  compressionRatio: number,
): number {
  if (role !== "upper") {
    return 0;
  }
  return -clamp(compressionRatio, 0, 1) * MODEL_MAX_COMPRESSION_OFFSET;
}

export function springScaleY(
  model: ParsedGlbModel,
  compressionRatio: number,
): number {
  const ratio = clamp(compressionRatio, 0, 1);
  return Math.max(
    0.15,
    (model.springSpanY - ratio * MODEL_MAX_COMPRESSION_OFFSET) /
      model.springSpanY,
  );
}

const scratchOperand = new Float32Array(16);
const scratchProduct = new Float32Array(16);
const projectionMatrices = createNodeMatrices();

export function createNodeMatrices(): NodeMatrices {
  return { mvp: new Float32Array(16), normalMat: new Float32Array(9) };
}

function premultiplyMat4(left: Float32Array, target: Float32Array): void {
  for (let col = 0; col < 4; col += 1) {
    const b0 = target[col * 4];
    const b1 = target[col * 4 + 1];
    const b2 = target[col * 4 + 2];
    const b3 = target[col * 4 + 3];
    target[col * 4] =
      left[0] * b0 + left[4] * b1 + left[8] * b2 + left[12] * b3;
    target[col * 4 + 1] =
      left[1] * b0 + left[5] * b1 + left[9] * b2 + left[13] * b3;
    target[col * 4 + 2] =
      left[2] * b0 + left[6] * b1 + left[10] * b2 + left[14] * b3;
    target[col * 4 + 3] =
      left[3] * b0 + left[7] * b1 + left[11] * b2 + left[15] * b3;
  }
}

function setTranslateMat4(
  out: Float32Array,
  x: number,
  y: number,
  z: number,
): void {
  out[0] = 1;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  out[4] = 0;
  out[5] = 1;
  out[6] = 0;
  out[7] = 0;
  out[8] = 0;
  out[9] = 0;
  out[10] = 1;
  out[11] = 0;
  out[12] = x;
  out[13] = y;
  out[14] = z;
  out[15] = 1;
}

function setScaleMat4(
  out: Float32Array,
  x: number,
  y: number,
  z: number,
): void {
  out[0] = x;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  out[4] = 0;
  out[5] = y;
  out[6] = 0;
  out[7] = 0;
  out[8] = 0;
  out[9] = 0;
  out[10] = z;
  out[11] = 0;
  out[12] = 0;
  out[13] = 0;
  out[14] = 0;
  out[15] = 1;
}

function setRotYMat4(out: Float32Array, rad: number): void {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out[0] = c;
  out[1] = 0;
  out[2] = -s;
  out[3] = 0;
  out[4] = 0;
  out[5] = 1;
  out[6] = 0;
  out[7] = 0;
  out[8] = s;
  out[9] = 0;
  out[10] = c;
  out[11] = 0;
  out[12] = 0;
  out[13] = 0;
  out[14] = 0;
  out[15] = 1;
}

function setRotZMat4(out: Float32Array, rad: number): void {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out[0] = c;
  out[1] = s;
  out[2] = 0;
  out[3] = 0;
  out[4] = -s;
  out[5] = c;
  out[6] = 0;
  out[7] = 0;
  out[8] = 0;
  out[9] = 0;
  out[10] = 1;
  out[11] = 0;
  out[12] = 0;
  out[13] = 0;
  out[14] = 0;
  out[15] = 1;
}

export function writeNodeMatrices(
  out: NodeMatrices,
  model: ParsedGlbModel,
  node: GlbMeshNode,
  pose: ModelRenderPose,
  canvasHalfPx: number,
): void {
  const scaleY = computeModelScale(model);
  const scaleXZ = computeModelScaleXZ(model);
  const anchorY = model.tipAnchor[1] + TIP_RADIUS / scaleY;
  const sy =
    node.role === "spring" ? springScaleY(model, pose.compressionRatio) : 1;
  const nodeOffsetY =
    node.offset[1] + nodeCompressionOffsetY(node.role, pose.compressionRatio);

  if (node.role === "spring") {
    setTranslateMat4(
      scratchProduct,
      node.offset[0],
      node.offset[1] - model.springMinY,
      node.offset[2],
    );
    setScaleMat4(scratchOperand, 1, sy, 1);
    premultiplyMat4(scratchOperand, scratchProduct);
    setTranslateMat4(scratchOperand, 0, model.springMinY, 0);
    premultiplyMat4(scratchOperand, scratchProduct);
  } else {
    setTranslateMat4(
      scratchProduct,
      node.offset[0],
      nodeOffsetY,
      node.offset[2],
    );
  }

  setTranslateMat4(
    scratchOperand,
    -model.tipAnchor[0],
    -anchorY,
    -model.tipAnchor[2],
  );
  premultiplyMat4(scratchOperand, scratchProduct);
  setRotYMat4(scratchOperand, MODEL_YAW_RAD);
  premultiplyMat4(scratchOperand, scratchProduct);
  setScaleMat4(scratchOperand, scaleXZ, scaleY, scaleXZ);
  premultiplyMat4(scratchOperand, scratchProduct);
  setRotZMat4(scratchOperand, -pose.angleRad);
  premultiplyMat4(scratchOperand, scratchProduct);
  const orthoScale = 1 / canvasHalfPx;
  setScaleMat4(scratchOperand, orthoScale, orthoScale, -orthoScale);
  premultiplyMat4(scratchOperand, scratchProduct);
  out.mvp.set(scratchProduct);

  setScaleMat4(scratchProduct, 1, scaleXZ / (scaleY * sy), 1);
  setRotYMat4(scratchOperand, MODEL_YAW_RAD);
  premultiplyMat4(scratchOperand, scratchProduct);
  setRotZMat4(scratchOperand, -pose.angleRad);
  premultiplyMat4(scratchOperand, scratchProduct);
  out.normalMat[0] = scratchProduct[0];
  out.normalMat[1] = scratchProduct[1];
  out.normalMat[2] = scratchProduct[2];
  out.normalMat[3] = scratchProduct[4];
  out.normalMat[4] = scratchProduct[5];
  out.normalMat[5] = scratchProduct[6];
  out.normalMat[6] = scratchProduct[8];
  out.normalMat[7] = scratchProduct[9];
  out.normalMat[8] = scratchProduct[10];
}

export function projectModelPointToStage(
  model: ParsedGlbModel,
  point: Vec3,
  role: GlbPartRole,
  offset: Vec3,
  pose: ModelRenderPose,
  canvasHalfPx: number,
): readonly [number, number] {
  writeNodeMatrices(
    projectionMatrices,
    model,
    { name: role, offset, primitives: [], role },
    pose,
    canvasHalfPx,
  );
  const mvp = projectionMatrices.mvp;
  const [x, y, z] = point;
  const clipX = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const clipY = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  return [pose.tipX + clipX * canvasHalfPx, pose.tipY - clipY * canvasHalfPx];
}
