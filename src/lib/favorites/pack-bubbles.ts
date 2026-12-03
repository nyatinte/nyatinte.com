export interface PackedBubble {
  size: number;
  x: number;
  y: number;
}

export interface BubbleLayout {
  bubbles: Array<PackedBubble>;
  height: number;
}

export const MIN_BUBBLE_GAP = 7;
export const LABEL_HEIGHT = 9;

const bubbleSizes = [46, 40, 36, 34, 32, 30, 28, 28, 26, 26, 24, 24];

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

function circleShape(bubble: PackedBubble): Circle {
  return {
    cx: bubble.x + bubble.size / 2,
    cy: bubble.y + bubble.size / 2,
    kind: "circle",
    radius: bubble.size / 2,
  };
}

function labelShape(bubble: PackedBubble): Rect {
  return {
    bottom: bubble.y + bubble.size + LABEL_HEIGHT,
    kind: "rect",
    left: bubble.x,
    right: bubble.x + bubble.size,
    top: bubble.y + bubble.size,
  };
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

function fits(bubbles: Array<PackedBubble>, candidate: PackedBubble): boolean {
  const candidateShapes = [circleShape(candidate), labelShape(candidate)];
  return bubbles.every((bubble) => {
    const shapes = [circleShape(bubble), labelShape(bubble)];
    return candidateShapes.every((first) =>
      shapes.every((second) => shapeDistance(first, second) >= MIN_BUBBLE_GAP),
    );
  });
}

export function packBubbles(count: number): BubbleLayout {
  if (count < 1) {
    return { bubbles: [], height: 0 };
  }

  if (count === 1) {
    const size = bubbleSizes[0];
    return {
      bubbles: [{ size, x: (100 - size) / 2, y: 0 }],
      height: size + LABEL_HEIGHT + MIN_BUBBLE_GAP,
    };
  }

  const bubbles: Array<PackedBubble> = [];
  for (let index = 0; index < count; index += 1) {
    const size = bubbleSizes[index % bubbleSizes.length];
    const maxX = 100 - size;
    let placed: PackedBubble | undefined;
    for (let y = 0; placed === undefined; y += 1) {
      for (let x = 0; x <= maxX; x += 1) {
        const candidate = { size, x, y };
        if (fits(bubbles, candidate)) {
          placed = candidate;
          break;
        }
      }
    }
    bubbles.push(placed);
  }

  const bottom = Math.max(
    ...bubbles.map((bubble) => bubble.y + bubble.size + LABEL_HEIGHT),
  );
  return { bubbles, height: bottom + MIN_BUBBLE_GAP };
}
