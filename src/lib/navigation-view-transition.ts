import { useBeforeLeave } from "@solidjs/router";
import { flush, onSettled } from "solid-js";
import { homeTransitionDirection } from "./home-transition";
import { shouldStartArticleTransition } from "./log/view-transition";

export function useViewTransitionNavigation() {
  useBeforeLeave((event) => {
    if (typeof event.to !== "string") {
      return;
    }
    const from = event.from.pathname;
    const to = event.to;
    const direction = homeTransitionDirection(from, to);
    if (
      !(direction || shouldStartArticleTransition(from, to)) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof document.startViewTransition !== "function"
    ) {
      return;
    }

    event.preventDefault();
    if (direction) {
      document.documentElement.dataset.homeTransition = direction;
    }
    const transition = document.startViewTransition(async () => {
      const settled = new Promise<void>((resolve) => onSettled(resolve));
      event.retry(true);
      flush();
      await settled;
    });
    void transition.finished.finally(() => {
      if (
        direction &&
        document.documentElement.dataset.homeTransition === direction
      ) {
        delete document.documentElement.dataset.homeTransition;
      }
    });
  });
}
