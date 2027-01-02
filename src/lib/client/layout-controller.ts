import { clearThemeTransition, readAppliedHomeTheme } from "../home-theme";
import { registerDocumentTransitionGuards } from "../log/document-transition";
import {
  type MobileKeyboardObserver,
  observeMobileKeyboard,
} from "../mobile-keyboard";
import { replayBlockedClick } from "../view-transition-click";
import {
  disposeThemeController,
  initThemeController,
  syncThemeDocument,
} from "./theme-controller";

const headerSelector = "[data-navigation-header]";
const navigationSelector = "[data-navigation]";
const fullReloadPaths = ["/pogo", "/slides"];

type RevealEvent = Event & { viewTransition?: ViewTransition };
type TransitionEvent = Event & {
  from?: URL;
  newDocument: Document;
  to?: URL;
  viewTransition?: ViewTransition;
};

let activeViewTransition: ViewTransition | null = null;
let documentTransitionCleanup: (() => void) | null = null;
let keyboardObserver: MobileKeyboardObserver | null = null;
let lifecycleController: AbortController | null = null;

function needsFullReload(pathname: string) {
  return fullReloadPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function trackViewTransition(transition: ViewTransition | undefined) {
  if (!transition) {
    return;
  }
  activeViewTransition = transition;
  void transition.finished
    .catch(() => undefined)
    .finally(() => {
      if (activeViewTransition === transition) {
        activeViewTransition = null;
      }
    });
}

function handleReveal(event: Event) {
  trackViewTransition((event as RevealEvent).viewTransition);
}

function handleBlockedClick(event: MouseEvent) {
  if (activeViewTransition) {
    void replayBlockedClick(event, activeViewTransition);
  }
}

function handleBeforePreparation(event: Event) {
  const { from, to } = event as TransitionEvent;
  if (
    needsFullReload(to?.pathname ?? "") ||
    needsFullReload(from?.pathname ?? "")
  ) {
    event.preventDefault();
    return;
  }
  clearThemeTransition();
}

function handleBeforeSwap(event: Event) {
  const { newDocument, viewTransition } = event as TransitionEvent;
  trackViewTransition(viewTransition);
  disposeThemeController();
  syncThemeDocument(newDocument, readAppliedHomeTheme());
  // 記事ページの scroll-behavior: smooth が差し替え時のスクロールを滑らせないよう遷移中だけ即時に固定する。
  newDocument.documentElement.style.scrollBehavior = "auto";
}

function initLayoutLifecycle() {
  if (lifecycleController) {
    return;
  }
  lifecycleController = new AbortController();
  const { signal } = lifecycleController;
  document.addEventListener(
    "astro:before-preparation",
    handleBeforePreparation,
    {
      signal,
    },
  );
  document.addEventListener("astro:before-swap", handleBeforeSwap, { signal });
  window.addEventListener("pagereveal", handleReveal, { signal });
  window.addEventListener("click", handleBlockedClick, {
    capture: true,
    signal,
  });
}

function initNavigationKeyboard() {
  keyboardObserver?.destroy();
  keyboardObserver = null;
  const header = document.querySelector<HTMLElement>(headerSelector);
  const navigation = document.querySelector<HTMLElement>(navigationSelector);
  if (!header || !navigation) {
    return;
  }
  keyboardObserver = observeMobileKeyboard((open) => {
    if (open) {
      header.dataset.keyboardOpen = "";
      navigation.setAttribute("aria-hidden", "true");
      navigation.inert = true;
      return;
    }
    delete header.dataset.keyboardOpen;
    navigation.removeAttribute("aria-hidden");
    navigation.inert = false;
  });
}

function initDocumentTransitionGuards() {
  documentTransitionCleanup?.();
  documentTransitionCleanup = null;
  if (document.documentElement.dataset.logDocViewTransition === undefined) {
    return;
  }
  documentTransitionCleanup = registerDocumentTransitionGuards();
}

export function initLayout() {
  initLayoutLifecycle();
  document.documentElement.style.removeProperty("scroll-behavior");
  initThemeController();
  initNavigationKeyboard();
  initDocumentTransitionGuards();
}
