import { createSignal, onCleanup } from "solid-js";
import { setPicking, status, subscribe } from "solid-grab";
import "./solid-grab-touch-toggle.css";

export function SolidGrabTouchToggle() {
  const [enabled, setEnabled] = createSignal(status().picking);

  const unsubscribe = subscribe((next) => setEnabled(next.picking));
  onCleanup(unsubscribe);
  onCleanup(() => setPicking(false));

  return (
    <button
      aria-label="solid-grab のタップ選択"
      aria-pressed={enabled() ? "true" : "false"}
      class="solid-grab-touch-toggle"
      data-solid-grab=""
      onClick={() => setPicking(!enabled())}
      type="button"
    >
      Grab
    </button>
  );
}
