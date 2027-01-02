import checkIcon from "@tabler/icons/outline/check.svg?url";
import { copyFeedback, copyPng } from "../clipboard";

const feedbackDuration = 800;
const resetDelay = 2000;

export function startImageCopyMenu() {
  const button = document.querySelector<HTMLButtonElement>(
    "[data-image-copy-png]",
  );
  const menu = document.querySelector<HTMLElement>(".prose .menu[popover]");
  const pngUrl = button?.dataset.imageCopyPng;
  if (!button || !menu || !pngUrl) {
    return;
  }
  const icon = button.querySelector<HTMLElement>(".share-action-icon");
  const idleIconStyle = icon?.getAttribute("style") ?? "";
  const status = menu.querySelector<HTMLElement>(".share-action-status");
  const labels = [
    ...button.querySelectorAll<HTMLElement>(".share-action-label"),
  ];
  const idleLabel = labels[0]?.textContent ?? "";
  let resetTimer = 0;
  let closeTimer = 0;

  function close() {
    if (menu?.matches(":popover-open")) {
      menu.hidePopover();
    }
  }

  function show(text: string) {
    if (status) {
      status.textContent = text;
    }
    const currentLabel = text || idleLabel;
    for (const label of labels) {
      const current = label.textContent === currentLabel;
      label.classList.toggle("is-current", current);
      if (current) {
        label.removeAttribute("aria-hidden");
      } else {
        label.setAttribute("aria-hidden", "true");
      }
    }
    if (icon) {
      if (text === copyFeedback.success) {
        icon.style.maskImage = `url("${checkIcon}")`;
      } else {
        icon.setAttribute("style", idleIconStyle);
      }
    }
  }

  button.addEventListener("click", async () => {
    clearTimeout(resetTimer);
    clearTimeout(closeTimer);
    const result = await copyPng(pngUrl);
    show(result);
    resetTimer = window.setTimeout(() => show(""), resetDelay);
    if (result === copyFeedback.success) {
      closeTimer = window.setTimeout(close, feedbackDuration);
    }
  });

  for (const link of menu.querySelectorAll<HTMLAnchorElement>("a[download]")) {
    link.addEventListener("click", close);
  }
}
