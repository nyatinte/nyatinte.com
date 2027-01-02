import { registerDocumentTransitionGuards } from "../log/document-transition";
import { observeMobileKeyboard } from "../mobile-keyboard";
import { replayBlockedClick } from "../view-transition-click";
import { initThemeController } from "./theme-controller";

const headerSelector = "[data-navigation-header]";
const navigationSelector = "[data-navigation]";

type RevealEvent = Event & { viewTransition?: ViewTransition };

function initNavigationKeyboard() {
  const header = document.querySelector<HTMLElement>(headerSelector);
  const navigation = document.querySelector<HTMLElement>(navigationSelector);
  if (!header || !navigation) {
    return;
  }
  observeMobileKeyboard((open) => {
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

function initBlockedClickReplay() {
  let activeTransition: ViewTransition | null = null;
  window.addEventListener("pagereveal", (event) => {
    const { viewTransition } = event as RevealEvent;
    if (!viewTransition) {
      return;
    }
    activeTransition = viewTransition;
    void viewTransition.finished
      .catch(() => undefined)
      .finally(() => {
        if (activeTransition === viewTransition) {
          activeTransition = null;
        }
      });
  });
  window.addEventListener(
    "click",
    (event) => {
      if (activeTransition) {
        void replayBlockedClick(event, activeTransition);
      }
    },
    true,
  );
}

export function initLayout() {
  initThemeController();
  initNavigationKeyboard();
  initBlockedClickReplay();
  if (document.documentElement.dataset.logDocViewTransition !== undefined) {
    registerDocumentTransitionGuards();
  }
}
