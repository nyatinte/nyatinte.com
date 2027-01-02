import {
  favoriteOrbTransitionName,
  favoriteTransitionSlug,
} from "./view-transition";

const storageKey = "nyatinte-favorite-orb-transition";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export interface OrbTransitionBubble {
  atRest: () => boolean;
  orb: HTMLElement;
  slug: string;
}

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

export function registerFavoriteDetailOrbTransition(): void {
  window.addEventListener("pageswap", (event) => {
    const slug = swapSlug(event);
    if (slug === null) {
      event.viewTransition?.skipTransition();
      return;
    }
    if (!canAnimate(event)) {
      return;
    }
    setOrbTransitionSlug(slug);
  });

  window.addEventListener("pagereveal", (event) => {
    consumeRevealSlug(event);
  });
}

export function registerFavoriteListOrbTransition(
  bubbles: ReadonlyArray<OrbTransitionBubble>,
): void {
  window.addEventListener("pageswap", (event) => {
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
  });

  window.addEventListener("pagereveal", (event) => {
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
  });
}
