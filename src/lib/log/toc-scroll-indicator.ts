interface TocScrollMetrics {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
}

interface TocScrollIndicator {
  overflow: boolean;
  heightRatio: number;
  topRatio: number;
  canScrollDown: boolean;
}

const minimumThumbRatio = 0.08;

export function getTocScrollIndicator({
  scrollTop,
  clientHeight,
  scrollHeight,
}: TocScrollMetrics): TocScrollIndicator {
  if (scrollHeight <= clientHeight + 1) {
    return {
      overflow: false,
      heightRatio: 1,
      topRatio: 0,
      canScrollDown: false,
    };
  }

  const heightRatio = Math.max(clientHeight / scrollHeight, minimumThumbRatio);
  const maxScroll = scrollHeight - clientHeight;
  const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
  return {
    overflow: true,
    heightRatio,
    topRatio: progress * (1 - heightRatio),
    canScrollDown: scrollTop + clientHeight < scrollHeight - 1,
  };
}
