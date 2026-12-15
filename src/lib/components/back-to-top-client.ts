import { backToTopScrollBehavior, shouldShowBackToTop } from "../back-to-top";

function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function scrollToTop() {
  window.scrollTo({
    behavior: backToTopScrollBehavior(prefersReducedMotion()),
    top: 0,
  });
  document
    .querySelector<HTMLElement>("header .wordmark")
    ?.focus({ preventScroll: true });
}

export function observeBackToTop(onVisible: (visible: boolean) => void) {
  const update = () => onVisible(shouldShowBackToTop(window.scrollY));
  update();
  window.addEventListener("scroll", update, { passive: true });
  return () => window.removeEventListener("scroll", update);
}
