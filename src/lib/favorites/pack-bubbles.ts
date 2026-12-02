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

const bubbleSizes = [46, 36, 40, 32, 38, 34, 42, 30, 36, 40, 32, 38];

function fits(bubbles: Array<PackedBubble>, candidate: PackedBubble): boolean {
  const centerX = candidate.x + candidate.size / 2;
  const centerY = candidate.y + candidate.size / 2;
  return bubbles.every((bubble) => {
    const distance = Math.hypot(
      centerX - (bubble.x + bubble.size / 2),
      centerY - (bubble.y + bubble.size / 2),
    );
    return distance >= candidate.size / 2 + bubble.size / 2 + MIN_BUBBLE_GAP;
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
      height: size + MIN_BUBBLE_GAP,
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

  const bottom = Math.max(...bubbles.map((bubble) => bubble.y + bubble.size));
  return { bubbles, height: bottom + MIN_BUBBLE_GAP };
}
