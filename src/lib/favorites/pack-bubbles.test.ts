import { expect, test } from "vite-plus/test";
import { MIN_BUBBLE_GAP, packBubbles } from "./pack-bubbles";
import type { PackedBubble } from "./pack-bubbles";

function gapBetween(first: PackedBubble, second: PackedBubble) {
  return (
    Math.hypot(
      first.x + first.size / 2 - (second.x + second.size / 2),
      first.y + first.size / 2 - (second.y + second.size / 2),
    ) -
    first.size / 2 -
    second.size / 2
  );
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

test("bubbles stay apart and inside the container for counts 1 to 12", () => {
  for (let count = 1; count <= 12; count += 1) {
    const { bubbles, height } = packBubbles(count);

    expect(bubbles).toHaveLength(count);
    expect(height).toBeGreaterThan(0);

    for (const bubble of bubbles) {
      expect(bubble.x).toBeGreaterThanOrEqual(0);
      expect(bubble.x + bubble.size).toBeLessThanOrEqual(100);
      expect(bubble.y).toBeGreaterThanOrEqual(0);
      expect(bubble.y + bubble.size).toBeLessThanOrEqual(height);
    }

    for (let first = 0; first < bubbles.length; first += 1) {
      for (let second = first + 1; second < bubbles.length; second += 1) {
        expect(
          gapBetween(bubbles[first], bubbles[second]),
        ).toBeGreaterThanOrEqual(MIN_BUBBLE_GAP);
      }
    }
  }
});
