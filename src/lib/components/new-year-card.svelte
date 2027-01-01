<script lang="ts">
  import { Spring, prefersReducedMotion } from "svelte/motion";
  import NewYearCardScene from "./new-year-card-scene.svelte";

  let { label }: { label: string } = $props();

  const HOVER_ANGLE = 8;
  const DRAG_ANGLE = 20;
  const TOUCH_SLOP = 4;
  const EDGE_DEPTHS = [-19, -17, -15, -13, -11, -9, -7, -5, -3, -1, 1];
  const FOLLOW = { damping: 0.9, stiffness: 0.4 };
  const SETTLE = { damping: 0.42, stiffness: 0.09 };

  const tilt = new Spring({ x: 0, y: 0 }, SETTLE);
  let grip: { clientX: number; clientY: number; x: number; y: number } | null =
    null;
  let dragging = $state(false);

  type StageEvent = PointerEvent & { currentTarget: HTMLElement };

  function steer(x: number, y: number, feel: typeof FOLLOW) {
    Object.assign(tilt, feel);
    tilt.target = { x, y };
  }

  function hold(event: StageEvent) {
    grip = {
      clientX: event.clientX,
      clientY: event.clientY,
      x: tilt.current.x,
      y: tilt.current.y,
    };
  }

  function grab(event: StageEvent) {
    if (
      prefersReducedMotion.current ||
      event.button !== 0 ||
      !event.isPrimary
    ) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    hold(event);
    dragging = event.pointerType === "mouse";
  }

  function follow(event: StageEvent) {
    if (prefersReducedMotion.current || !event.isPrimary) {
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    if (!grip) {
      if (event.pointerType === "mouse") {
        const offset = (position: number, start: number, size: number) =>
          Math.tanh(((position - start) / size) * 2 - 1) * HOVER_ANGLE;
        steer(
          -offset(event.clientY, box.top, box.height),
          offset(event.clientX, box.left, box.width),
          SETTLE,
        );
      }
      return;
    }
    const moveX = event.clientX - grip.clientX;
    const moveY = event.clientY - grip.clientY;
    if (!dragging) {
      if (Math.abs(moveX) < TOUCH_SLOP || Math.abs(moveX) < Math.abs(moveY)) {
        return;
      }
      dragging = true;
      hold(event);
      return;
    }
    const reach = box.width / 2;
    steer(
      grip.x - Math.tanh(moveY / reach) * DRAG_ANGLE,
      grip.y + Math.tanh(moveX / reach) * DRAG_ANGLE,
      FOLLOW,
    );
  }

  function release() {
    grip = null;
    dragging = false;
    steer(0, 0, SETTLE);
  }
</script>

<div class="new-year">
  <div
    aria-label={label}
    class="stage"
    class:dragging
    onlostpointercapture={release}
    onpointerdown={grab}
    onpointerleave={release}
    onpointermove={follow}
    role="img"
  >
    <div
      aria-hidden="true"
      class="pose"
      style:--tilt-x={`${tilt.current.x}deg`}
      style:--tilt-y={`${tilt.current.y}deg`}
      style:--shine={`${50 + tilt.current.y * 2.5}%`}
    >
      <div class="shadow"></div>
      <div class="card">
        {#each EDGE_DEPTHS as depth (depth)}
          <span class="edge" class:front={depth === 1} style:--z={depth}></span>
        {/each}
        <NewYearCardScene />
        <span class="shine"></span>
      </div>
    </div>
  </div>
</div>

<style>
  .new-year {
    --card-width: min(92cqi, 32rem, 60svh);
    --u: calc(var(--card-width) / 330);
    margin-block: 1rem 2rem;
    container-type: inline-size;
  }
  .stage {
    display: grid;
    place-items: center;
    padding-block: 1.5rem 4rem;
    cursor: grab;
    user-select: none;
    touch-action: pan-y pinch-zoom;
    perspective: calc(1000 * var(--u));
  }
  .stage.dragging {
    cursor: grabbing;
  }
  .pose,
  .card {
    transform-style: preserve-3d;
  }
  .pose {
    transform: rotateX(calc(2deg + var(--tilt-x)))
      rotateY(calc(-5deg + var(--tilt-y)));
  }
  .card {
    position: relative;
    inline-size: var(--card-width);
    aspect-ratio: 330 / 488;
    color-scheme: light;
  }
  .edge,
  .shine {
    position: absolute;
    inset: 0;
    pointer-events: none;
    border-radius: calc(5 * var(--u));
  }
  .edge {
    border: calc(11 * var(--u)) solid oklch(88% 0.025 85deg);
    transform: translateZ(calc(var(--z) * var(--u)));
  }
  .front {
    border-color: oklch(98% 0.01 85deg);
  }
  .shine {
    background: linear-gradient(
      110deg,
      transparent 35%,
      oklch(100% 0 0deg / 16%) 50%,
      transparent 65%
    );
    background-position: var(--shine) 0;
    background-size: 300% 100%;
    transform: translateZ(calc(2 * var(--u)));
  }
  .shadow {
    position: absolute;
    inset: calc(8 * var(--u));
    border-radius: calc(8 * var(--u));
    box-shadow:
      0 calc(10 * var(--u)) calc(14 * var(--u))
        light-dark(oklch(30% 0.05 240deg / 30%), oklch(5% 0.02 240deg / 60%)),
      0 calc(26 * var(--u)) calc(44 * var(--u))
        light-dark(oklch(30% 0.05 240deg / 32%), oklch(5% 0.02 240deg / 70%));
    transform: translateZ(calc(-45 * var(--u)));
  }
  @media (prefers-reduced-motion: reduce) {
    .stage {
      cursor: default;
    }
  }
</style>
