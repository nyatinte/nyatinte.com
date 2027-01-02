import { scrollToTop, shouldShowBackToTop } from "../back-to-top";

const buttonSelector = "[data-back-to-top]";

let controller: AbortController | null = null;

function backToTop() {
  scrollToTop(matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function initBackToTop() {
  controller?.abort();
  controller = null;
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>(buttonSelector),
  ];
  if (buttons.length === 0) {
    return;
  }

  const current = new AbortController();
  controller = current;
  const { signal } = current;

  const update = () => {
    const visible = shouldShowBackToTop(window.scrollY);
    for (const button of buttons) {
      button.hidden = !visible;
    }
  };

  for (const button of buttons) {
    button.addEventListener("click", backToTop, { signal });
  }
  window.addEventListener("scroll", update, { passive: true, signal });
  update();
}
