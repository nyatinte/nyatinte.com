export interface PackedBubble {
  labelAbove: boolean;
  size: number;
  x: number;
  y: number;
}

export interface BubbleLayout {
  bubbles: Array<PackedBubble>;
  height: number;
}

const bubbleSizes = [46, 40, 36, 34, 32, 30, 28, 28, 26, 26, 24, 24];
const DRIFT_PX = 6;
const VISUAL_GAP_PX = 8;
const MIN_TAP_PX = 44;
const GOLDEN_DEGREES = (Math.PI * (3 - Math.sqrt(5)) * 180) / Math.PI;
const bubbleAngles = [22, 158, 204, 294, 338, 68, 114, 248];
const CJK = /[\u3000-\u9fff\uff00-\uffef]/u;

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

interface LabelBox {
  height: number;
  width: number;
}

type Shape = Circle | Rect;

function fontSizePx(width: number): number {
  return Math.min(14.4, Math.max(10.88, width * 0.028));
}

function estimateTextWidth(title: string, fontSize: number): number {
  let width = 0;
  for (const character of title) {
    width += CJK.test(character) ? fontSize : fontSize * 0.55;
  }
  return width;
}

function labelBox(title: string, bubbleSize: number, width: number): LabelBox {
  const fontSize = fontSizePx(width);
  const textPx = estimateTextWidth(title, fontSize);
  const bubblePx = (bubbleSize / 100) * width;
  const paddingPx = 4;
  const linePx = fontSize * 1.2;
  const wrapped = textPx > bubblePx - 2;
  const boxPx = wrapped ? bubblePx : Math.min(bubblePx, textPx + 8);
  return {
    height: (((wrapped ? linePx * 2 : linePx) + paddingPx) / width) * 100,
    width: (boxPx / width) * 100,
  };
}

function fallbackLabel(bubbleSize: number, width: number): LabelBox {
  const fontSize = fontSizePx(width);
  return {
    height: ((fontSize * 1.2 * 2 + 4) / width) * 100,
    width: bubbleSize,
  };
}

function circleShape(bubble: PackedBubble): Circle {
  return {
    cx: bubble.x + bubble.size / 2,
    cy: bubble.y + bubble.size / 2,
    kind: "circle",
    radius: bubble.size / 2,
  };
}

function labelShape(bubble: PackedBubble, label: LabelBox): Rect {
  const inset = (bubble.size - label.width) / 2;
  if (bubble.labelAbove) {
    return {
      bottom: bubble.y,
      kind: "rect",
      left: bubble.x + inset,
      right: bubble.x + bubble.size - inset,
      top: bubble.y - label.height,
    };
  }
  return {
    bottom: bubble.y + bubble.size + label.height,
    kind: "rect",
    left: bubble.x + inset,
    right: bubble.x + bubble.size - inset,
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

function fits(
  bubbles: Array<PackedBubble>,
  labels: Array<LabelBox>,
  candidate: PackedBubble,
  candidateLabel: LabelBox,
  gap: number,
): boolean {
  const candidateShapes = [
    circleShape(candidate),
    labelShape(candidate, candidateLabel),
  ];
  return bubbles.every((bubble, index) => {
    const shapes = [circleShape(bubble), labelShape(bubble, labels[index])];
    return candidateShapes.every((first) =>
      shapes.every((second) => shapeDistance(first, second) >= gap),
    );
  });
}

function placeBubbles(
  sizes: Array<number>,
  labels: Array<LabelBox>,
  gap: number,
): Array<PackedBubble> {
  const firstSize = sizes[0];
  const bubbles: Array<PackedBubble> = [
    {
      labelAbove: false,
      size: firstSize,
      x: -firstSize / 2,
      y: -firstSize / 2,
    },
  ];
  const firstRadius = firstSize / 2;
  const lastBubbleAngle = bubbleAngles.at(-1) ?? 0;

  for (let index = 1; index < sizes.length; index += 1) {
    const size = sizes[index];
    const radius = size / 2;
    const degrees =
      bubbleAngles[index - 1] ??
      lastBubbleAngle + (index - bubbleAngles.length) * GOLDEN_DEGREES;
    const angle = (degrees * Math.PI) / 180;
    const labelAbove = Math.sin(angle) < 0;
    let placed: PackedBubble | undefined;
    for (
      let distance = firstRadius + radius + gap;
      placed === undefined;
      distance += 0.1
    ) {
      const candidate = {
        labelAbove,
        size,
        x: Math.cos(angle) * distance - radius,
        y: Math.sin(angle) * distance - radius,
      };
      if (fits(bubbles, labels, candidate, labels[index], gap)) {
        placed = candidate;
      }
    }
    bubbles.push(placed);
  }

  return bubbles;
}

function measure(sizes: Array<number>, labels: Array<LabelBox>, gap: number) {
  const bubbles = placeBubbles(sizes, labels, gap);
  const minX = Math.min(...bubbles.map((bubble) => bubble.x));
  const maxX = Math.max(...bubbles.map((bubble) => bubble.x + bubble.size));
  const minY = Math.min(
    ...bubbles.map((bubble, index) =>
      bubble.labelAbove ? bubble.y - labels[index].height : bubble.y,
    ),
  );
  const maxY = Math.max(
    ...bubbles.map((bubble, index) =>
      bubble.labelAbove
        ? bubble.y + bubble.size
        : bubble.y + bubble.size + labels[index].height,
    ),
  );
  return {
    bubbles,
    height: maxY - minY,
    maxX,
    minX,
    minY,
    width: maxX - minX,
  };
}

export function packBubbles(
  count: number,
  widthPx: number,
  titles: Array<string> = [],
): BubbleLayout {
  if (count < 1) {
    return { bubbles: [], height: 0 };
  }

  const width = Math.max(1, widthPx);
  const gap = ((DRIFT_PX * 2 + VISUAL_GAP_PX) / width) * 100;
  const margin = (DRIFT_PX / width) * 100;
  const targetWidth = 100 - margin * 2;
  const baseSizes = Array.from(
    { length: count },
    (_, index) => bubbleSizes[index % bubbleSizes.length],
  );
  const minScale = Math.min(
    1,
    (MIN_TAP_PX / width) * (100 / Math.min(...baseSizes)),
  );
  const labelsFor = (sizes: Array<number>) =>
    sizes.map((size, index) =>
      titles[index] === undefined
        ? fallbackLabel(size, width)
        : labelBox(titles[index], size, width),
    );
  const fit = (scale: number) => {
    const sizes = baseSizes.map((size) => size * scale);
    return measure(sizes, labelsFor(sizes), gap);
  };

  let low = minScale;
  let high = 1;
  let scale = minScale;
  if (fit(high).width <= targetWidth) {
    scale = high;
  } else {
    for (let step = 0; step < 24; step += 1) {
      const mid = (low + high) / 2;
      if (fit(mid).width <= targetWidth) {
        scale = mid;
        low = mid;
      } else {
        high = mid;
      }
    }
  }

  const layout = fit(scale);
  const centerX = (layout.minX + layout.maxX) / 2;
  return {
    bubbles: layout.bubbles.map((bubble) => ({
      labelAbove: bubble.labelAbove,
      size: bubble.size,
      x: bubble.x - centerX + 50,
      y: bubble.y - layout.minY + margin,
    })),
    height: layout.height + margin * 2,
  };
}
