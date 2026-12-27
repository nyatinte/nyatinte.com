export const backToTopThreshold = 300;

export function shouldShowBackToTop(scrollY: number): boolean {
  return scrollY >= backToTopThreshold;
}

export function backToTopScrollBehavior(
  prefersReducedMotion: boolean,
): ScrollBehavior {
  return prefersReducedMotion ? "instant" : "smooth";
}

export function scrollToTop(prefersReducedMotion: boolean) {
  window.scrollTo({
    behavior: backToTopScrollBehavior(prefersReducedMotion),
    top: 0,
  });
  document
    .querySelector<HTMLElement>("header .wordmark")
    ?.focus({ preventScroll: true });
}
