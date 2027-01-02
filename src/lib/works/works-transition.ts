import {
  workFrameTransitionName,
  workTitleTransitionName,
  worksTransitionSlug,
} from "./view-transition";

const storageKey = "nyatinte-works-transition";
const transitionAttribute = "data-works-transition";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const worksPath = "/works";
const cardSelector = "a.work-card";
const frameSelector = ".frame";
const titleSelector = ".title";
const previousPagerSelector = ".pager-link:not(.pager-next)";
const nextPagerSelector = ".pager-link.pager-next";
const animatedImageSelector = "a.work-card img[data-animated-src]";

interface WorkCardElements {
  frame: HTMLElement;
  slug: string;
  title: HTMLElement;
}

export function worksTransitionSlugState(): string | null {
  return sessionStorage.getItem(storageKey);
}

export function setWorksTransitionSlug(slug: string): void {
  sessionStorage.setItem(storageKey, slug);
}

export function clearWorksTransitionSlug(): void {
  sessionStorage.removeItem(storageKey);
}

function prefersReducedMotion(): boolean {
  return matchMedia(reducedMotionQuery).matches;
}

function swapSlug(event: PageSwapEvent): string | null {
  const url = event.activation?.entry.url ?? null;
  if (url === null) {
    return null;
  }
  return worksTransitionSlug(location.pathname, new URL(url).pathname);
}

function canAnimate(event: PageRevealEvent | PageSwapEvent): boolean {
  return !prefersReducedMotion() && event.viewTransition !== null;
}

function consumeRevealSlug(event: PageRevealEvent): string | null {
  const slug = worksTransitionSlugState();
  clearWorksTransitionSlug();
  if (slug === null || !canAnimate(event)) {
    event.viewTransition?.skipTransition();
    return null;
  }
  return slug;
}

function collectWorkCards(): Array<WorkCardElements> {
  const cards: Array<WorkCardElements> = [];
  for (const anchor of document.querySelectorAll<HTMLAnchorElement>(
    cardSelector,
  )) {
    const frame = anchor.querySelector<HTMLElement>(frameSelector);
    const title = anchor.querySelector<HTMLElement>(titleSelector);
    if (frame === null || title === null) {
      continue;
    }
    const href = anchor.getAttribute("href") ?? "";
    cards.push({
      frame,
      slug: href.slice(href.lastIndexOf("/") + 1),
      title,
    });
  }
  return cards;
}

function finishAfterTransition(
  event: PageRevealEvent,
  card: WorkCardElements | null,
): void {
  void event.viewTransition?.finished
    .catch(() => undefined)
    .finally(() => {
      if (card !== null) {
        card.frame.style.removeProperty("view-transition-name");
        card.title.style.removeProperty("view-transition-name");
      }
      document.documentElement.removeAttribute(transitionAttribute);
    });
}

function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as Partial<HTMLElement> | null;
  return (
    element?.isContentEditable === true ||
    element?.matches?.("input, textarea, select") === true
  );
}

function pagerHref(selector: string): string | null {
  const link = document.querySelector<HTMLAnchorElement>(selector);
  return link?.getAttribute("href") ?? null;
}

export function registerWorksListTransition(): void {
  const cards = collectWorkCards();

  window.addEventListener("pageswap", (event) => {
    const slug = swapSlug(event);
    const card =
      slug === null ? undefined : cards.find((item) => item.slug === slug);
    if (card === undefined) {
      event.viewTransition?.skipTransition();
      return;
    }
    if (!canAnimate(event)) {
      return;
    }
    document.documentElement.setAttribute(transitionAttribute, "");
    card.frame.style.viewTransitionName = workFrameTransitionName;
    card.title.style.viewTransitionName = workTitleTransitionName;
    setWorksTransitionSlug(card.slug);
  });

  window.addEventListener("pagereveal", (event) => {
    const slug = consumeRevealSlug(event);
    if (slug === null) {
      return;
    }
    const card = cards.find((item) => item.slug === slug);
    if (card === undefined) {
      return;
    }
    document.documentElement.setAttribute(transitionAttribute, "");
    card.frame.style.viewTransitionName = workFrameTransitionName;
    card.title.style.viewTransitionName = workTitleTransitionName;
    finishAfterTransition(event, card);
  });
}

export function registerWorksDetailTransition(): void {
  window.addEventListener("pageswap", (event) => {
    const slug = swapSlug(event);
    if (slug === null) {
      event.viewTransition?.skipTransition();
      return;
    }
    if (!canAnimate(event)) {
      return;
    }
    document.documentElement.setAttribute(transitionAttribute, "");
    setWorksTransitionSlug(slug);
  });

  window.addEventListener("pagereveal", (event) => {
    if (consumeRevealSlug(event) === null) {
      return;
    }
    document.documentElement.setAttribute(transitionAttribute, "");
    finishAfterTransition(event, null);
  });
}

export function registerWorkCardAnimations(): void {
  for (const image of document.querySelectorAll<HTMLImageElement>(
    animatedImageSelector,
  )) {
    const animatedSrc = image.dataset.animatedSrc;
    const card = image.closest<HTMLAnchorElement>(cardSelector);
    if (animatedSrc === undefined || card === null) {
      continue;
    }
    const staticSrc = image.getAttribute("src") ?? "";
    const start = () => {
      if (prefersReducedMotion()) {
        return;
      }
      if (image.getAttribute("src") !== animatedSrc) {
        image.src = animatedSrc;
      }
    };
    const stop = () => {
      if (image.getAttribute("src") !== staticSrc) {
        image.src = staticSrc;
      }
    };
    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") {
        return;
      }
      start();
    });
    card.addEventListener("pointerleave", stop);
    card.addEventListener("focusin", start);
    card.addEventListener("focusout", stop);
  }
}

export function registerWorkDetailKeyboard(): void {
  window.addEventListener("keydown", (event) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      location.href = worksPath;
      return;
    }
    if (event.key === "ArrowLeft") {
      const href = pagerHref(previousPagerSelector);
      if (href !== null) {
        event.preventDefault();
        location.href = href;
      }
      return;
    }
    if (event.key === "ArrowRight") {
      const href = pagerHref(nextPagerSelector);
      if (href !== null) {
        event.preventDefault();
        location.href = href;
      }
    }
  });
}
