interface TocActiveHeadingInput {
  headingPositions: Array<{ id: string; top: number }>;
  scrollMargin?: number;
  viewportHeight: number;
}

const readingZoneRatio = 0.2;

export function getActiveHeadingId({
  headingPositions,
  viewportHeight,
  scrollMargin = 96,
}: TocActiveHeadingInput): string {
  const [first] = headingPositions;
  if (!first) {
    return "";
  }

  const readingZone = Math.max(viewportHeight * readingZoneRatio, scrollMargin);
  const [active] = [...headingPositions]
    .filter(({ top }) => top <= readingZone)
    .sort((left, right) => right.top - left.top);
  return active?.id ?? first.id;
}
