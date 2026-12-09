import arrowUp from "@tabler/icons/outline/arrow-up.svg?url";
import { createSignal, onSettled } from "solid-js";
import "./back-to-top.css";

export function BackToTop() {
  const [visible, setVisible] = createSignal(false);
  let scrollToTop: (() => void) | undefined;

  onSettled(() => {
    let disposed = false;
    const triggers = ["scroll", "pointerdown"] as const;
    let stop: (() => void) | undefined;
    const start = () => {
      for (const trigger of triggers) {
        window.removeEventListener(trigger, start);
      }
      void import("./back-to-top-client").then((client) => {
        if (disposed) {
          return;
        }
        scrollToTop = client.scrollToTop;
        stop = client.observeBackToTop(setVisible);
      });
    };
    for (const trigger of triggers) {
      window.addEventListener(trigger, start, { passive: true });
    }
    return () => {
      disposed = true;
      for (const trigger of triggers) {
        window.removeEventListener(trigger, start);
      }
      stop?.();
    };
  });

  return (
    <button
      aria-label="ページの先頭へ戻る"
      class="back-to-top"
      hidden={!visible()}
      onClick={() => scrollToTop?.()}
      style={{ "--back-to-top-icon": `url("${arrowUp}")` }}
      title="ページの先頭へ戻る"
      type="button"
    >
      <span aria-hidden="true" class="icon" />
    </button>
  );
}
