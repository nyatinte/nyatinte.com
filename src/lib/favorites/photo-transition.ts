import {
  type BeforePreparationEvent,
  type BeforeSwapEvent,
  onBeforePreparation,
  onBeforeSwap,
  onPageLoad,
} from "../client/page-lifecycle";
import {
  favoritePhotoTransitionName,
  favoriteTransitionSlug,
} from "./view-transition";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const listSelector = "main.favorites";
const detailSelector = "main.favorite";
const listPhotoSelector = (slug: string) => `a[href="/favorites/${slug}"] img`;

let listActive = false;

function prefersReducedMotion(): boolean {
  return matchMedia(reducedMotionQuery).matches;
}

function namePhoto(image: HTMLElement, slug: string): void {
  image.style.viewTransitionName = favoritePhotoTransitionName(slug);
}

function clearPhotoName(image: HTMLElement): void {
  image.style.removeProperty("view-transition-name");
}

function preparePhoto(event: BeforePreparationEvent): void {
  if (!listActive) {
    return;
  }
  const slug = favoriteTransitionSlug(location.pathname, event.to.pathname);
  if (slug === null) {
    return;
  }
  const image = document.querySelector<HTMLElement>(listPhotoSelector(slug));
  if (image !== null) {
    namePhoto(image, slug);
  }
}

function swapPhoto(event: BeforeSwapEvent): void {
  const slug = favoriteTransitionSlug(location.pathname, event.to.pathname);
  const viewTransition = event.viewTransition;
  if (slug === null || viewTransition === null || prefersReducedMotion()) {
    return;
  }
  const image = event.newDocument.querySelector<HTMLElement>(
    listPhotoSelector(slug),
  );
  if (image === null) {
    return;
  }
  namePhoto(image, slug);
  void viewTransition.finished
    .catch(() => undefined)
    .finally(() => clearPhotoName(image));
}

function bindPhotoTransition(): void {
  listActive = document.querySelector(listSelector) !== null;
  if (!listActive && document.querySelector(detailSelector) === null) {
    return;
  }
  onBeforePreparation(preparePhoto);
  onBeforeSwap(swapPhoto);
}

export function registerFavoritePhotoTransition(): void {
  onPageLoad(bindPhotoTransition);
}
