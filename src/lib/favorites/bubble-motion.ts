export interface Point {
  x: number;
  y: number;
}

export interface MotionState extends Point {
  vx: number;
  vy: number;
}

export const DRAG_THRESHOLD_PX = 7;
export const DRAG_LIMIT_PX = 56;
export const NUDGE_MAX_PX = 14;

const PULL_FACTOR = 0.55;
const SPRING_STIFFNESS = 170;
const SPRING_DAMPING = 26;
const MAX_STEP_SECONDS = 1 / 30;
const SETTLE_DISTANCE_PX = 0.1;
const SETTLE_VELOCITY_PX_PER_SECOND = 1;
const NUDGE_RANGE_DIAMETERS = 1.6;
const NUDGE_FACTOR = 0.5;
const DEFAULT_DRAGGED_DIAMETER_PX = 160;
const MIN_DISTANCE_PX = 0.001;
const LIMIT_SAFETY = 1e-12;

function capLength(x: number, y: number, limit: number): Point {
  const length = Math.hypot(x, y);
  if (length <= limit || length === 0) {
    return { x, y };
  }
  const scale = (limit / length) * (1 - LIMIT_SAFETY);
  return { x: x * scale, y: y * scale };
}

export function exceedsDragThreshold(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
}

export function dampedPull(
  dx: number,
  dy: number,
  limit = DRAG_LIMIT_PX,
): Point {
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return { x: 0, y: 0 };
  }
  const pulled = Math.min(length * PULL_FACTOR, Math.max(0, limit));
  const scale = pulled / length;
  return capLength(dx * scale, dy * scale, Math.max(0, limit));
}

export function stepSpring(
  state: MotionState,
  target: Point,
  dtSeconds: number,
): MotionState {
  const dt = Math.min(Math.max(dtSeconds, 0), MAX_STEP_SECONDS);
  const ax =
    (target.x - state.x) * SPRING_STIFFNESS - state.vx * SPRING_DAMPING;
  const ay =
    (target.y - state.y) * SPRING_STIFFNESS - state.vy * SPRING_DAMPING;
  const vx = state.vx + ax * dt;
  const vy = state.vy + ay * dt;
  return { x: state.x + vx * dt, y: state.y + vy * dt, vx, vy };
}

export function isSettled(state: MotionState, target: Point = { x: 0, y: 0 }) {
  return (
    Math.hypot(state.x - target.x, state.y - target.y) <= SETTLE_DISTANCE_PX &&
    Math.hypot(state.vx, state.vy) <= SETTLE_VELOCITY_PX_PER_SECOND
  );
}

export function nudgeTarget(
  bubbleCenter: Point,
  draggedCenter: Point,
  draggedOffset: Point,
  draggedDiameter = DEFAULT_DRAGGED_DIAMETER_PX,
): Point {
  const dx = bubbleCenter.x - draggedCenter.x;
  const dy = bubbleCenter.y - draggedCenter.y;
  const distance = Math.hypot(dx, dy);
  const range = draggedDiameter * NUDGE_RANGE_DIAMETERS;
  if (distance < MIN_DISTANCE_PX || distance >= range) {
    return { x: 0, y: 0 };
  }
  const remaining = 1 - distance / range;
  const falloff = remaining * remaining * (3 - 2 * remaining);
  const magnitude = Math.min(
    NUDGE_MAX_PX,
    Math.hypot(draggedOffset.x, draggedOffset.y) * NUDGE_FACTOR * falloff,
  );
  return capLength(
    (dx / distance) * magnitude,
    (dy / distance) * magnitude,
    NUDGE_MAX_PX,
  );
}
