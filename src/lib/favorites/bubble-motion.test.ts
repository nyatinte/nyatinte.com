import { expect, test } from "vite-plus/test";
import {
  dampedPull,
  exceedsDragThreshold,
  isSettled,
  nudgeTarget,
  stepSpring,
} from "./bubble-motion";
import type { MotionState } from "./bubble-motion";

const frame = 1 / 60;
const home = { x: 0, y: 0 };

test("a movement becomes a drag only at 7px or more", () => {
  expect(exceedsDragThreshold(0, 0)).toBe(false);
  expect(exceedsDragThreshold(4, 4)).toBe(false);
  expect(exceedsDragThreshold(6.9, 0)).toBe(false);
  expect(exceedsDragThreshold(7, 0)).toBe(true);
  expect(exceedsDragThreshold(-7, 0)).toBe(true);
  expect(exceedsDragThreshold(5, 5)).toBe(true);
});

test("the damped pull never exceeds its limit", () => {
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
    for (const distance of [1, 10, 100, 1000]) {
      const pull = dampedPull(
        Math.cos(angle) * distance,
        Math.sin(angle) * distance,
      );
      expect(Math.hypot(pull.x, pull.y)).toBeLessThanOrEqual(56);
    }
  }

  const small = dampedPull(10, 0);
  expect(small.x).toBeGreaterThan(0);
  expect(small.x).toBeLessThan(10);
  expect(small.y).toBe(0);
});

test("the spring converges to its target and settles", () => {
  let state: MotionState = { x: 56, y: -40, vx: 0, vy: 0 };
  let steps = 0;
  while (!isSettled(state, home) && steps < 600) {
    state = stepSpring(state, home, frame);
    steps += 1;
  }

  expect(steps).toBeLessThan(600);
  expect(isSettled(state, home)).toBe(true);
  expect(Math.hypot(state.x, state.y)).toBeLessThanOrEqual(0.1);
});

test("a large dt is clamped and does not blow up", () => {
  const next = stepSpring({ x: 56, y: -40, vx: 0, vy: 0 }, home, 10);

  expect(Number.isFinite(next.x)).toBe(true);
  expect(Number.isFinite(next.y)).toBe(true);
  expect(Number.isFinite(next.vx)).toBe(true);
  expect(Number.isFinite(next.vy)).toBe(true);
  expect(Math.hypot(next.x, next.y)).toBeLessThanOrEqual(72);
});

test("nudgeTarget pushes a neighbor away from the dragged bubble", () => {
  const dragged = { x: 0, y: 0 };
  const offset = { x: 20, y: 0 };
  const nudge = nudgeTarget({ x: 100, y: 0 }, dragged, offset, 160);

  expect(nudge.x).toBeGreaterThan(0);
  expect(nudge.y).toBeCloseTo(0);
  expect(Math.hypot(nudge.x, nudge.y)).toBeLessThanOrEqual(14);
});

test("nudgeTarget is zero for a far neighbor", () => {
  const nudge = nudgeTarget(
    { x: 1000, y: 0 },
    { x: 0, y: 0 },
    { x: 56, y: 0 },
    160,
  );

  expect(nudge).toEqual({ x: 0, y: 0 });
});

test("nudgeTarget is capped", () => {
  const nudge = nudgeTarget(
    { x: 10, y: 0 },
    { x: 0, y: 0 },
    { x: 500, y: 0 },
    160,
  );

  expect(Math.hypot(nudge.x, nudge.y)).toBeCloseTo(14);

  const diagonal = nudgeTarget(
    { x: 10, y: 10 },
    { x: 0, y: 0 },
    { x: 500, y: 500 },
    160,
  );
  expect(Math.hypot(diagonal.x, diagonal.y)).toBeLessThanOrEqual(14);
});
