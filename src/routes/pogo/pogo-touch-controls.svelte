<script lang="ts">
  import {
    bindPointer,
    unbindPointer,
    type PogoControl,
    type PogoInputEvent,
    type PogoPointerBinds,
  } from "../../lib/pogo/input";
  import "./pogo-touch.css";

  let { onEvent }: { onEvent: (event: PogoInputEvent) => void } = $props();

  let binds: PogoPointerBinds = new Map();
  let pressed = $state<Record<PogoControl, boolean>>({
    jump: false,
    left: false,
    right: false,
  });

  function press(event: PointerEvent, control: PogoControl): void {
    event.preventDefault();
    const button = event.currentTarget as HTMLButtonElement;
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Pointer Events: setPointerCapture throws if the pointerId is not active
    }
    const result = bindPointer(binds, event.pointerId, control);
    binds = result.binds;
    if (!result.event) {
      return;
    }
    pressed[result.event.control] = result.event.pressed;
    onEvent(result.event);
  }

  function release(event: PointerEvent): void {
    const button = event.currentTarget as HTMLButtonElement;
    try {
      if (button.hasPointerCapture(event.pointerId)) {
        button.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer Events: releasePointerCapture throws if the pointerId is not active
    }
    const result = unbindPointer(binds, event.pointerId);
    binds = result.binds;
    if (!result.event) {
      return;
    }
    pressed[result.event.control] = result.event.pressed;
    onEvent(result.event);
  }

  function preventContextMenu(event: MouseEvent): void {
    event.preventDefault();
  }
</script>

<div class="pogo-touch">
  <div class="pogo-touch-cluster">
    <button
      aria-pressed={pressed.left}
      class="pogo-touch-button"
      data-pogo-touch="left"
      oncontextmenu={preventContextMenu}
      onlostpointercapture={release}
      onpointercancel={release}
      onpointerdown={(event) => press(event, "left")}
      onpointerup={release}
      type="button"
    >
      左
    </button>
    <button
      aria-pressed={pressed.right}
      class="pogo-touch-button"
      data-pogo-touch="right"
      oncontextmenu={preventContextMenu}
      onlostpointercapture={release}
      onpointercancel={release}
      onpointerdown={(event) => press(event, "right")}
      onpointerup={release}
      type="button"
    >
      右
    </button>
  </div>
  <button
    aria-pressed={pressed.jump}
    class="pogo-touch-button"
    data-pogo-touch="jump"
    oncontextmenu={preventContextMenu}
    onlostpointercapture={release}
    onpointercancel={release}
    onpointerdown={(event) => press(event, "jump")}
    onpointerup={release}
    type="button"
  >
    ジャンプ
  </button>
</div>
