import { isServer } from "@solidjs/web";
import arrowUp from "@tabler/icons/outline/arrow-up.svg?url";
import { createMemo, createSignal, onSettled } from "solid-js";
import { backToTopScrollBehavior, shouldShowBackToTop } from "../back-to-top";
import "./back-to-top.css";

function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function backToTop() {
  window.scrollTo({
    behavior: backToTopScrollBehavior(prefersReducedMotion()),
    top: 0,
  });
  document
    .querySelector<HTMLElement>("header .wordmark")
    ?.focus({ preventScroll: true });
}

export function BackToTop() {
  const [scrollY, setScrollY] = createSignal(0);
  const visible = createMemo(() => shouldShowBackToTop(scrollY()));
  const updateScroll = () => setScrollY(window.scrollY);

  if (!isServer) {
    onSettled(() => {
      updateScroll();
      window.addEventListener("scroll", updateScroll, { passive: true });
      return () => window.removeEventListener("scroll", updateScroll);
    });
  }

  return (
    <button
      aria-label="ページの先頭へ戻る"
      class="back-to-top"
      hidden={!visible()}
      onClick={backToTop}
      style={{ "--back-to-top-icon": `url("${arrowUp}")` }}
      title="ページの先頭へ戻る"
      type="button"
    >
      <span aria-hidden="true" class="icon" />
    </button>
  );
}
