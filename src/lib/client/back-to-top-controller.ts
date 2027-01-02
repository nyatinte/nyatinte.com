import { scrollToTop, shouldShowBackToTop } from "../back-to-top";

const buttonSelector = "[data-back-to-top]";

function backToTop() {
  scrollToTop(matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function initBackToTop() {
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>(buttonSelector),
  ];
  if (buttons.length === 0) {
    return;
  }

  const update = () => {
    const visible = shouldShowBackToTop(window.scrollY);
    for (const button of buttons) {
      button.hidden = !visible;
    }
  };

  for (const button of buttons) {
    button.addEventListener("click", backToTop);
  }
  window.addEventListener("scroll", update, { passive: true });
  update();
}
