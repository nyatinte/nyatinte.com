import {
  type BeforePreparationEvent,
  type BeforeSwapEvent,
  onBeforePreparation,
  onBeforeSwap,
  onPageLoad,
} from "../client/page-lifecycle";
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
const detailSelector = "main.detail";
const cardLinkSelector = (slug: string) => `a.work-card[href="/works/${slug}"]`;

interface WorkCardElements {
  frame: HTMLElement;
  slug: string;
  title: HTMLElement;
}

let listCards: Array<WorkCardElements> = [];
let detailActive = false;
let hooksRegistered = false;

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

function isWorksActive(): boolean {
  return listCards.length > 0 || detailActive;
}

function nameCard(frame: HTMLElement, title: HTMLElement): void {
  frame.style.viewTransitionName = workFrameTransitionName;
  title.style.viewTransitionName = workTitleTransitionName;
}

function clearCardNames(frame: HTMLElement, title: HTMLElement): void {
  frame.style.removeProperty("view-transition-name");
  title.style.removeProperty("view-transition-name");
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

function prepareWorks(event: BeforePreparationEvent): void {
  const slug = worksTransitionSlug(location.pathname, event.to.pathname);
  if (slug === null) {
    return;
  }
  const card = listCards.find((item) => item.slug === slug);
  if (card === undefined) {
    return;
  }
  nameCard(card.frame, card.title);
}

function swapWorks(event: BeforeSwapEvent): void {
  const slug = worksTransitionSlug(location.pathname, event.to.pathname);
  if (slug === null) {
    if (isWorksActive()) {
      event.viewTransition?.skipTransition();
    }
    return;
  }
  if (prefersReducedMotion()) {
    return;
  }
  const viewTransition = event.viewTransition;
  if (viewTransition === null) {
    return;
  }
  event.newDocument.documentElement.setAttribute(transitionAttribute, "");
  const anchor =
    listCards.length > 0
      ? null
      : event.newDocument.querySelector<HTMLAnchorElement>(
          cardLinkSelector(slug),
        );
  const frame = anchor?.querySelector<HTMLElement>(frameSelector) ?? null;
  const title = anchor?.querySelector<HTMLElement>(titleSelector) ?? null;
  if (frame !== null && title !== null) {
    nameCard(frame, title);
  }
  void viewTransition.finished
    .catch(() => undefined)
    .finally(() => {
      document.documentElement.removeAttribute(transitionAttribute);
      if (frame !== null && title !== null) {
        clearCardNames(frame, title);
      }
    });
}

function ensureHooks(): void {
  if (hooksRegistered) {
    return;
  }
  hooksRegistered = true;
  onBeforePreparation(prepareWorks);
  onBeforeSwap(swapWorks);
}

function finishAfterTransition(
  event: PageRevealEvent,
  card: WorkCardElements | null,
): void {
  void event.viewTransition?.finished
    .catch(() => undefined)
    .finally(() => {
      if (card !== null) {
        clearCardNames(card.frame, card.title);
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

function bindWorksListTransition() {
  const cards = collectWorkCards();
  listCards = cards;
  ensureHooks();
  const controller = new AbortController();
  const { signal } = controller;

  window.addEventListener(
    "pageswap",
    (event) => {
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
      nameCard(card.frame, card.title);
      setWorksTransitionSlug(card.slug);
    },
    { signal },
  );

  window.addEventListener(
    "pagereveal",
    (event) => {
      const slug = consumeRevealSlug(event);
      if (slug === null) {
        return;
      }
      const card = cards.find((item) => item.slug === slug);
      if (card === undefined) {
        return;
      }
      document.documentElement.setAttribute(transitionAttribute, "");
      nameCard(card.frame, card.title);
      finishAfterTransition(event, card);
    },
    { signal },
  );

  return () => {
    controller.abort();
    listCards = [];
  };
}

function bindWorksDetailTransition() {
  if (document.querySelector(detailSelector) === null) {
    return;
  }
  detailActive = true;
  ensureHooks();
  const controller = new AbortController();
  const { signal } = controller;

  window.addEventListener(
    "pageswap",
    (event) => {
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
    },
    { signal },
  );

  window.addEventListener(
    "pagereveal",
    (event) => {
      if (consumeRevealSlug(event) === null) {
        return;
      }
      document.documentElement.setAttribute(transitionAttribute, "");
      finishAfterTransition(event, null);
    },
    { signal },
  );

  return () => {
    controller.abort();
    detailActive = false;
  };
}

function bindWorkCardAnimations() {
  const controller = new AbortController();
  const { signal } = controller;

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
    card.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "touch") {
          return;
        }
        start();
      },
      { signal },
    );
    card.addEventListener("pointerleave", stop, { signal });
    card.addEventListener("focusin", start, { signal });
    card.addEventListener("focusout", stop, { signal });
  }

  return () => controller.abort();
}

function bindWorkDetailKeyboard() {
  if (document.querySelector(detailSelector) === null) {
    return;
  }
  const controller = new AbortController();

  window.addEventListener(
    "keydown",
    (event) => {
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
    },
    { signal: controller.signal },
  );

  return () => controller.abort();
}

export function registerWorksListTransition(): void {
  onPageLoad(bindWorksListTransition);
}

export function registerWorksDetailTransition(): void {
  onPageLoad(bindWorksDetailTransition);
}

export function registerWorkCardAnimations(): void {
  onPageLoad(bindWorkCardAnimations);
}

export function registerWorkDetailKeyboard(): void {
  onPageLoad(bindWorkDetailKeyboard);
}
