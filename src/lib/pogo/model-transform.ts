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

export function createNodeMatrices(): NodeMatrices {
  return { mvp: new Float32Array(16), normalMat: new Float32Array(9) };
}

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

const scratch0 = new Float32Array(16);
const scratch1 = new Float32Array(16);
const scratch2 = new Float32Array(16);
const scratch3 = new Float32Array(16);

function mulMat4(out: Float32Array, a: Float32Array, b: Float32Array): void {
  for (let col = 0; col < 4; col += 1) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}

function setTranslateMat4(
  out: Float32Array,
  x: number,
  y: number,
  z: number,
): void {
  out.fill(0);
  out[0] = 1;
  out[5] = 1;
  out[10] = 1;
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
  out.fill(0);
  out[0] = x;
  out[5] = y;
  out[10] = z;
  out[15] = 1;
}

function setRotYMat4(out: Float32Array, rad: number): void {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out.fill(0);
  out[0] = c;
  out[2] = -s;
  out[5] = 1;
  out[8] = s;
  out[10] = c;
  out[15] = 1;
}

function setRotZMat4(out: Float32Array, rad: number): void {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  out.fill(0);
  out[0] = c;
  out[1] = s;
  out[4] = -s;
  out[5] = c;
  out[10] = 1;
  out[15] = 1;
}

export function buildNodeMatrices(
  model: ParsedGlbModel,
  node: GlbMeshNode,
  pose: ModelRenderPose,
  canvasHalfPx: number,
  out: NodeMatrices = createNodeMatrices(),
): NodeMatrices {
  const scaleY = computeModelScale(model);
  const scaleXZ = computeModelScaleXZ(model);
  const sy =
    node.role === "spring" ? springScaleY(model, pose.compressionRatio) : 1;
  const nodeOffsetY =
    node.offset[1] + nodeCompressionOffsetY(node.role, pose.compressionRatio);

  if (node.role === "spring") {
    setTranslateMat4(
      scratch0,
      node.offset[0],
      node.offset[1] - model.springMinY,
      node.offset[2],
    );
    setScaleMat4(scratch1, 1, sy, 1);
    mulMat4(scratch2, scratch1, scratch0);
    setTranslateMat4(scratch0, 0, model.springMinY, 0);
    mulMat4(scratch3, scratch0, scratch2);
  } else {
    setTranslateMat4(scratch3, node.offset[0], nodeOffsetY, node.offset[2]);
  }

  const anchorY = model.tipAnchor[1] + TIP_RADIUS / scaleY;
  setTranslateMat4(
    scratch0,
    -model.tipAnchor[0],
    -anchorY,
    -model.tipAnchor[2],
  );
  mulMat4(scratch2, scratch0, scratch3);

  setRotYMat4(scratch0, MODEL_YAW_RAD);
  setScaleMat4(scratch1, scaleXZ, scaleY, scaleXZ);
  mulMat4(scratch3, scratch1, scratch0);

  setRotZMat4(scratch0, -pose.angleRad);
  mulMat4(scratch1, scratch0, scratch3);

  mulMat4(scratch3, scratch1, scratch2);
  const inverseHalfPx = 1 / canvasHalfPx;
  setScaleMat4(scratch0, inverseHalfPx, inverseHalfPx, -inverseHalfPx);
  mulMat4(out.mvp, scratch0, scratch3);

  setScaleMat4(scratch0, 1, scaleXZ / (scaleY * sy), 1);
  setRotYMat4(scratch1, MODEL_YAW_RAD);
  mulMat4(scratch2, scratch1, scratch0);
  setRotZMat4(scratch3, -pose.angleRad);
  mulMat4(scratch0, scratch3, scratch2);

  const normalMat = out.normalMat;
  normalMat[0] = scratch0[0];
  normalMat[1] = scratch0[1];
  normalMat[2] = scratch0[2];
  normalMat[3] = scratch0[4];
  normalMat[4] = scratch0[5];
  normalMat[5] = scratch0[6];
  normalMat[6] = scratch0[8];
  normalMat[7] = scratch0[9];
  normalMat[8] = scratch0[10];

  return out;
}

export function projectModelPointToStage(
  model: ParsedGlbModel,
  point: Vec3,
  role: GlbPartRole,
  offset: Vec3,
  pose: ModelRenderPose,
  canvasHalfPx: number,
): readonly [number, number] {
  const { mvp } = buildNodeMatrices(
    model,
    { name: role, offset, primitives: [], role },
    pose,
    canvasHalfPx,
  );
  const [x, y, z] = point;
  const clipX = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const clipY = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  return [pose.tipX + clipX * canvasHalfPx, pose.tipY - clipY * canvasHalfPx];
}
