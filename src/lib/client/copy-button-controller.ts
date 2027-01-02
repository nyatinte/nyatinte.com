import { copyFeedback, copyPng, copyText } from "../clipboard";

const buttonSelector = "[data-copy-action]";
const iconSelector = "[data-copy-icon]";
const labelSelector = "[data-copy-label]";
const statusSelector = "[data-copy-status]";
const resetDelay = 2000;

type FeedbackKind = "failure" | "idle" | "success";

let controller: AbortController | null = null;

function feedbackKind(message: string): FeedbackKind {
  if (message === copyFeedback.success) {
    return "success";
  }
  if (message === copyFeedback.failure) {
    return "failure";
  }
  return "idle";
}

function feedbackText(kind: FeedbackKind) {
  if (kind === "success") {
    return copyFeedback.success;
  }
  return kind === "failure" ? copyFeedback.failure : "";
}

async function mdxMarkdown(slug: string) {
  try {
    const response = await fetch(`/log/${slug}.md`);
    if (!response.ok) {
      return;
    }
    return await response.text();
  } catch {
    return;
  }
}

function runCopy(button: HTMLButtonElement) {
  const { copyImage, copyMdxSlug, copyText: text } = button.dataset;
  if (copyImage) {
    return copyPng(copyImage);
  }
  if (copyMdxSlug) {
    return copyText(mdxMarkdown(copyMdxSlug));
  }
  return copyText(text ?? "");
}

function statusElement(button: HTMLButtonElement): Element | null {
  const next = button.nextElementSibling;
  if (next?.matches(statusSelector)) {
    return next;
  }
  return button.parentElement?.querySelector(statusSelector) ?? null;
}

function showFeedback(button: HTMLButtonElement, kind: FeedbackKind) {
  for (const label of button.querySelectorAll<HTMLElement>(labelSelector)) {
    const current = label.dataset.copyLabel === kind;
    label.classList.toggle("is-current", current);
    if (current) {
      label.removeAttribute("aria-hidden");
    } else {
      label.setAttribute("aria-hidden", "true");
    }
  }
  const icon = button.querySelector<HTMLElement>(iconSelector);
  const iconUrl =
    kind === "success"
      ? icon?.dataset.copyIconSuccess
      : icon?.dataset.copyIconIdle;
  if (icon && iconUrl) {
    icon.style.maskImage = `url("${iconUrl}")`;
  }
  const status = statusElement(button);
  if (status) {
    status.textContent = feedbackText(kind);
  }
}

export function initCopyButtons() {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  const { signal } = current;

  for (const button of document.querySelectorAll<HTMLButtonElement>(
    buttonSelector,
  )) {
    let timer: number | undefined;
    signal.addEventListener("abort", () => clearTimeout(timer));
    button.addEventListener(
      "click",
      async () => {
        const message = await runCopy(button);
        showFeedback(button, feedbackKind(message));
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          showFeedback(button, "idle");
        }, resetDelay);
      },
      { signal },
    );
  }
}
