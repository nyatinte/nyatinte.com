import { createSignal, flush, onCleanup } from "solid-js";
import { setPicking, subscribe } from "solid-grab";
import "./solid-grab-touch-toggle.css";

export function SolidGrabTouchToggle() {
  const [enabled, setEnabled] = createSignal(false);

  const update = (next: boolean) => {
    setEnabled(next);
    flush();
    setPicking(next);
  };

  const unsubscribe = subscribe((next) => {
    if (enabled() && !next.picking) {
      setPicking(true);
    }
  });
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      update(false);
    }
  };
  window.addEventListener("keydown", onKeydown, { capture: true });
  onCleanup(() => {
    unsubscribe();
    window.removeEventListener("keydown", onKeydown, { capture: true });
    setPicking(false);
  });

  return (
    <button
      aria-label="solid-grab のタップ選択"
      aria-pressed={enabled() ? "true" : "false"}
      class="solid-grab-touch-toggle"
      data-solid-grab=""
      onClick={() => update(!enabled())}
      type="button"
    >
      Grab
    </button>
  );
}
