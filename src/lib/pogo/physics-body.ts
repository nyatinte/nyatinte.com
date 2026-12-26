import type { Point2D } from "./coords";

const X = 0;
const Y = 1;
const ANGLE = 2;
const VELOCITY_X = 3;
const VELOCITY_Y = 4;
const SPIN = 5;

export type PhysicsBody = {
  angvel(): number;
  linvel(): Point2D;
  rotation(): number;
  setAngvel(value: number, wake?: boolean): void;
  setLinvel(value: Point2D, wake?: boolean): void;
  setRotation(value: number, wake?: boolean): void;
  setTranslation(value: Point2D, wake?: boolean): void;
  translation(): Point2D;
};

export function createPhysicsBody(
  state: Float64Array,
  offset: number,
): PhysicsBody {
  return {
    angvel: () => state[offset + SPIN],
    linvel: () => ({
      x: state[offset + VELOCITY_X],
      y: state[offset + VELOCITY_Y],
    }),
    rotation: () => state[offset + ANGLE],
    setAngvel(value) {
      state[offset + SPIN] = value;
    },
    setLinvel(value) {
      state[offset + VELOCITY_X] = value.x;
      state[offset + VELOCITY_Y] = value.y;
    },
    setRotation(value) {
      state[offset + ANGLE] = value;
    },
    setTranslation(value) {
      state[offset + X] = value.x;
      state[offset + Y] = value.y;
    },
    translation: () => ({ x: state[offset + X], y: state[offset + Y] }),
  };
}
