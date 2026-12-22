export interface SlidePosition {
  page: number;
  step: number;
}

export type SlideDirection = 1 | -1;

function stepsAt(stepCounts: ReadonlyArray<number>, page: number) {
  return stepCounts[page - 1] ?? 0;
}

export function moveSlidePosition(
  position: SlidePosition,
  direction: SlideDirection,
  stepCounts: ReadonlyArray<number>,
): SlidePosition {
  const total = stepCounts.length;
  if (direction === 1) {
    if (position.step < stepsAt(stepCounts, position.page)) {
      return { page: position.page, step: position.step + 1 };
    }
    return position.page < total
      ? { page: position.page + 1, step: 0 }
      : position;
  }
  if (position.step > 0) {
    return { page: position.page, step: position.step - 1 };
  }
  return position.page > 1
    ? { page: position.page - 1, step: stepsAt(stepCounts, position.page - 1) }
    : position;
}
