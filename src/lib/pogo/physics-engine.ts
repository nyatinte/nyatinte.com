import {
  BODY_FRICTION,
  BODY_TO_TIP_PX,
  FIXED_STEP_SEC,
  GRAVITY_M_PER_SEC2,
  PHYSICS_SUBSTEPS,
  PLAYER_HEIGHT,
  SAFE_MIN_JOINT_LENGTH_PX,
  STICK_MASS_KG,
  TERRAIN_FRICTION,
  TERRAIN_MIN_EDGE_PX,
  TIP_FRICTION,
  TIP_RADIUS,
  TORSO_MASS_KG,
} from "./constants";
import { metersToPx, pxToMeters, type Point2D } from "./coords";
import { createPhysicsBody } from "./physics-body";
import { buildPolylineGeometry } from "./polyline";
import type { TerrainPolyline } from "./simulate-types";

const TIP_OFFSET = 6;
const MOTOR_OFFSET = 12;
const PIVOT_OFFSET = 15;
const PARAMETER_OFFSET = 18;
const TORSO_CONTACT_OFFSET = 32;
const TIP_CONTACT_OFFSET = 53;
const CONTACT_SIZE = 5;
const STATE_SIZE = 74;

export type PhysicsContact = {
  readonly normal: Point2D;
  readonly point: Point2D;
};

type PhysicsExports = WebAssembly.Exports & {
  __wasm_call_ctors: () => void;
  blood_alloc: (size: number, align: number) => number;
  memory: WebAssembly.Memory;
  pogo_blocked: (
    state: number,
    stateLength: number,
    terrain: number,
    terrainLength: number,
    x: number,
    y: number,
    angle: number,
  ) => number;
  pogo_step: (
    state: number,
    stateLength: number,
    terrain: number,
    terrainLength: number,
  ) => void;
};

function terrainSegments(
  terrain: ReadonlyArray<TerrainPolyline>,
): Array<number> {
  return terrain.flatMap(({ closed, points }) => {
    const geometry = buildPolylineGeometry(points, closed, TERRAIN_MIN_EDGE_PX);
    if (!geometry) {
      return [];
    }
    return [...geometry.indices].flatMap((index) => [
      pxToMeters(geometry.vertices[index * 2]),
      -pxToMeters(geometry.vertices[index * 2 + 1]),
    ]);
  });
}

export function createPhysicsEngine(
  module: WebAssembly.Module,
  terrain: ReadonlyArray<TerrainPolyline>,
) {
  const wasm = new WebAssembly.Instance(module).exports as PhysicsExports;
  wasm.__wasm_call_ctors();
  const segments = terrainSegments(terrain);
  const statePointer =
    wasm.blood_alloc((STATE_SIZE + segments.length) * 8, 16) >>> 0;
  if (statePointer === 0) {
    throw new Error("Physics engine could not allocate its state");
  }
  const terrainPointer = statePointer + STATE_SIZE * 8;
  const state = new Float64Array(wasm.memory.buffer, statePointer, STATE_SIZE);
  state.fill(0);
  new Float64Array(wasm.memory.buffer, terrainPointer, segments.length).set(
    segments,
  );
  state.set(
    [
      -GRAVITY_M_PER_SEC2,
      FIXED_STEP_SEC / PHYSICS_SUBSTEPS,
      pxToMeters(SAFE_MIN_JOINT_LENGTH_PX),
      pxToMeters(BODY_TO_TIP_PX),
      pxToMeters(TIP_RADIUS),
      pxToMeters(PLAYER_HEIGHT / 2 - TIP_RADIUS),
      TORSO_MASS_KG,
      STICK_MASS_KG,
      (BODY_FRICTION + TERRAIN_FRICTION) / 2,
      (TIP_FRICTION + TERRAIN_FRICTION) / 2,
    ],
    PARAMETER_OFFSET,
  );

  function readContacts(offset: number): Array<PhysicsContact> {
    return Array.from({ length: state[offset] }, (_, index) => {
      const at = offset + 1 + index * CONTACT_SIZE;
      return {
        normal: { x: state[at], y: -state[at + 1] },
        point: { x: metersToPx(state[at + 2]), y: -metersToPx(state[at + 3]) },
      };
    });
  }

  return {
    isTorsoBlocked: (position: Point2D, angle: number) =>
      wasm.pogo_blocked(
        statePointer,
        STATE_SIZE,
        terrainPointer,
        segments.length,
        position.x,
        position.y,
        angle,
      ) !== 0,
    setMotor(targetM: number, stiffness: number, damping: number) {
      state.set([targetM, stiffness, damping], MOTOR_OFFSET);
    },
    setPivot(anchor: Point2D | null) {
      state.set(anchor ? [1, anchor.x, anchor.y] : [0, 0, 0], PIVOT_OFFSET);
    },
    step() {
      wasm.pogo_step(statePointer, STATE_SIZE, terrainPointer, segments.length);
    },
    stick: createPhysicsBody(state, TIP_OFFSET),
    tipContacts: () => readContacts(TIP_CONTACT_OFFSET),
    torso: createPhysicsBody(state, 0),
    torsoContacts: () => readContacts(TORSO_CONTACT_OFFSET),
  };
}
