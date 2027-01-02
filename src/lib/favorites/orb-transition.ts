import {
  type BeforePreparationEvent,
  type BeforeSwapEvent,
  onBeforePreparation,
  onBeforeSwap,
  onPageLoad,
} from "../client/page-lifecycle";
import {
  favoriteOrbTransitionName,
  favoriteTransitionSlug,
} from "./view-transition";

const storageKey = "nyatinte-favorite-orb-transition";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const listBubbleOrbSelector = (slug: string) =>
  `.scene a.bubble[href="/favorites/${slug}"] .orb`;
const detailSelector = "main.favorite";

export interface OrbTransitionBubble {
  atRest: () => boolean;
  orb: HTMLElement;
  slug: string;
}

let listBubbles: ReadonlyArray<OrbTransitionBubble> = [];
let detailActive = false;
let hooksRegistered = false;

export function orbTransitionSlug(): string | null {
  return sessionStorage.getItem(storageKey);
}

export function setOrbTransitionSlug(slug: string): void {
  sessionStorage.setItem(storageKey, slug);
}

export function clearOrbTransitionSlug(): void {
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
  return favoriteTransitionSlug(location.pathname, new URL(url).pathname);
}

function canAnimate(event: PageRevealEvent | PageSwapEvent): boolean {
  return !prefersReducedMotion() && event.viewTransition !== null;
}

function consumeRevealSlug(event: PageRevealEvent): string | null {
  const slug = orbTransitionSlug();
  clearOrbTransitionSlug();
  if (slug === null || !canAnimate(event)) {
    event.viewTransition?.skipTransition();
    return null;
  }
  return slug;
}

function isFavoritesActive(): boolean {
  return listBubbles.length > 0 || detailActive;
}

function prepareOrb(event: BeforePreparationEvent): void {
  const slug = favoriteTransitionSlug(location.pathname, event.to.pathname);
  if (slug === null) {
    return;
  }
  const bubble = listBubbles.find((candidate) => candidate.slug === slug);
  if (bubble === undefined || !bubble.atRest()) {
    return;
  }
  bubble.orb.style.viewTransitionName = favoriteOrbTransitionName(slug);
}

function swapOrb(event: BeforeSwapEvent): void {
  const slug = favoriteTransitionSlug(location.pathname, event.to.pathname);
  if (slug === null) {
    if (isFavoritesActive()) {
      event.viewTransition?.skipTransition();
    }
    return;
  }
  if (listBubbles.length > 0 || prefersReducedMotion()) {
    return;
  }
  const viewTransition = event.viewTransition;
  if (viewTransition === null) {
    return;
  }
  const orb = event.newDocument.querySelector<HTMLElement>(
    listBubbleOrbSelector(slug),
  );
  if (orb === null) {
    return;
  }
  orb.style.viewTransitionName = favoriteOrbTransitionName(slug);
  void viewTransition.finished
    .catch(() => undefined)
    .finally(() => {
      orb.style.removeProperty("view-transition-name");
    });
}

function ensureHooks(): void {
  if (hooksRegistered) {
    return;
  }
  hooksRegistered = true;
  onBeforePreparation(prepareOrb);
  onBeforeSwap(swapOrb);
}

function bindDetailTransition() {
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
      setOrbTransitionSlug(slug);
    },
    { signal },
  );

  window.addEventListener(
    "pagereveal",
    (event) => {
      consumeRevealSlug(event);
    },
    { signal },
  );

  return () => {
    controller.abort();
    detailActive = false;
  };
}

export function registerFavoriteDetailOrbTransition(): void {
  onPageLoad(bindDetailTransition);
}

export function registerFavoriteListOrbTransition(
  bubbles: ReadonlyArray<OrbTransitionBubble>,
): () => void {
  listBubbles = bubbles;
  ensureHooks();
  const controller = new AbortController();
  const { signal } = controller;

  window.addEventListener(
    "pageswap",
    (event) => {
      const slug = swapSlug(event);
      const bubble =
        slug === null
          ? undefined
          : bubbles.find((candidate) => candidate.slug === slug);
      if (bubble === undefined || !bubble.atRest()) {
        event.viewTransition?.skipTransition();
        return;
      }
      if (!canAnimate(event)) {
        return;
      }
      bubble.orb.style.viewTransitionName = favoriteOrbTransitionName(
        bubble.slug,
      );
      setOrbTransitionSlug(bubble.slug);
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
      const bubble = bubbles.find((candidate) => candidate.slug === slug);
      if (bubble === undefined) {
        return;
      }
      bubble.orb.style.viewTransitionName = favoriteOrbTransitionName(slug);
      void event.viewTransition?.finished
        .catch(() => undefined)
        .finally(() => {
          bubble.orb.style.removeProperty("view-transition-name");
        });
    },
    { signal },
  );

  return () => {
    controller.abort();
    listBubbles = [];
  };
}
