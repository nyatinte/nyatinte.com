import { expect, test } from "vite-plus/test";
import { packBubbles } from "./pack-bubbles";
import type { PackedBubble } from "./pack-bubbles";

const MINIMUM_GAP = 7;
const LABEL_HEIGHT = 9;

interface Circle {
  cx: number;
  cy: number;
  kind: "circle";
  radius: number;
}

interface Rect {
  bottom: number;
  kind: "rect";
  left: number;
  right: number;
  top: number;
}

type Shape = Circle | Rect;

function shapes(bubble: PackedBubble): Array<Shape> {
  return [
    {
      cx: bubble.x + bubble.size / 2,
      cy: bubble.y + bubble.size / 2,
      kind: "circle",
      radius: bubble.size / 2,
    },
    {
      bottom: bubble.y + bubble.size + LABEL_HEIGHT,
      kind: "rect",
      left: bubble.x,
      right: bubble.x + bubble.size,
      top: bubble.y + bubble.size,
    },
  ];
}

function pointToRectDistance(x: number, y: number, rect: Rect): number {
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  return Math.hypot(dx, dy);
}

function rectDistance(first: Rect, second: Rect): number {
  const dx = Math.max(first.left - second.right, second.left - first.right, 0);
  const dy = Math.max(first.top - second.bottom, second.top - first.bottom, 0);
  return Math.hypot(dx, dy);
}

function shapeDistance(first: Shape, second: Shape): number {
  if (first.kind === "circle") {
    if (second.kind === "circle") {
      return (
        Math.hypot(first.cx - second.cx, first.cy - second.cy) -
        first.radius -
        second.radius
      );
    }
    return pointToRectDistance(first.cx, first.cy, second) - first.radius;
  }
  if (second.kind === "circle") {
    return pointToRectDistance(second.cx, second.cy, first) - second.radius;
  }
  return rectDistance(first, second);
}

test("packBubbles is deterministic", () => {
  for (const count of [1, 2, 5, 12]) {
    expect(packBubbles(count)).toEqual(packBubbles(count));
  }
});

test("a single bubble is centered horizontally", () => {
  const { bubbles } = packBubbles(1);

  expect(bubbles).toHaveLength(1);
  const bubble = bubbles[0];
  expect(bubble.x + bubble.size / 2).toBeCloseTo(50);
});

test("leads with the largest bubble and never grows down the list", () => {
  const { bubbles } = packBubbles(6);

  expect(bubbles[0].size).toBe(
    Math.max(...bubbles.map((bubble) => bubble.size)),
  );
  for (let index = 0; index < bubbles.length - 1; index += 1) {
    expect(bubbles[index].size).toBeGreaterThanOrEqual(bubbles[index + 1].size);
  }
});

test("packs six bubbles into a compact block", () => {
  expect(packBubbles(6).height).toBeLessThanOrEqual(160);
});

test("keeps bubble orbs apart under the widest drift", () => {
  const minScenePx = 280;
  const maxDriftUnits = (size: number) =>
    Math.max((4 / minScenePx) * 100, size * 0.026);
  const { bubbles } = packBubbles(6);

  for (let first = 0; first < bubbles.length; first += 1) {
    for (let second = first + 1; second < bubbles.length; second += 1) {
      expect(
        shapeDistance(shapes(bubbles[first])[0], shapes(bubbles[second])[0]),
      ).toBeGreaterThan(
        maxDriftUnits(bubbles[first].size) +
          maxDriftUnits(bubbles[second].size),
      );
    }
  }
});

test("keeps every bubble at least 44px wide on the narrowest scene", () => {
  const minScenePx = 280;

  for (const bubble of packBubbles(6).bubbles) {
    expect((bubble.size / 100) * minScenePx).toBeGreaterThanOrEqual(44);
  }
});

test("bubbles and labels stay apart and inside the container", () => {
  for (let count = 1; count <= 12; count += 1) {
    const { bubbles, height } = packBubbles(count);

    expect(bubbles).toHaveLength(count);
    expect(height).toBeGreaterThan(0);

    for (const bubble of bubbles) {
      expect(bubble.x).toBeGreaterThanOrEqual(0);
      expect(bubble.x + bubble.size).toBeLessThanOrEqual(100);
      expect(bubble.y).toBeGreaterThanOrEqual(0);
      expect(bubble.y + bubble.size).toBeLessThanOrEqual(height);
      expect(bubble.y + bubble.size + LABEL_HEIGHT).toBeLessThanOrEqual(height);
    }

    for (let first = 0; first < bubbles.length; first += 1) {
      for (let second = first + 1; second < bubbles.length; second += 1) {
        for (const firstShape of shapes(bubbles[first])) {
          for (const secondShape of shapes(bubbles[second])) {
            expect(
              shapeDistance(firstShape, secondShape),
            ).toBeGreaterThanOrEqual(MINIMUM_GAP);
          }
        }
      }
    }
  }
});
