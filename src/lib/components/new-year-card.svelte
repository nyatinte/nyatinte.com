<script lang="ts">
  import { Spring, prefersReducedMotion } from "svelte/motion";
  import cardJpeg from "../assets/new-year-card.jpg";
  import cardPng from "../assets/new-year-card.png";
  import cardWebp from "../assets/new-year-card.webp";
  import ImageCopyMenu from "./image-copy-menu.svelte";
  import NewYearCardScene from "./new-year-card-scene.svelte";

  let { label }: { label: string } = $props();

  const HOVER_ANGLE = 8;
  const DRAG_ANGLE = 20;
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

  function grab(event: StageEvent) {
    if (
      prefersReducedMotion.current ||
      event.button !== 0 ||
      !event.isPrimary ||
      event.target === event.currentTarget
    ) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    grip = {
      clientX: event.clientX,
      clientY: event.clientY,
      x: tilt.current.x,
      y: tilt.current.y,
    };
    dragging = true;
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
  <div class="actions">
    <ImageCopyMenu
      jpeg={cardJpeg}
      name="happy-new-year-2027"
      png={cardPng}
      webp={cardWebp}
    />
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
    user-select: none;
    perspective: calc(1000 * var(--u));
  }
  .actions {
    display: flex;
    justify-content: center;
  }
  .pose,
  .card {
    transform-style: preserve-3d;
  }
  .pose {
    transform: rotateX(var(--tilt-x)) rotateY(var(--tilt-y));
  }
  .card {
    --card-sky: oklch(88.02% 0.036 216.59deg);
    --card-sea: oklch(74.89% 0.0597 220.17deg);
    --card-distant-ice: oklch(90.95% 0.029 207.44deg);
    --card-glacier: oklch(95.48% 0.0138 202.46deg);
    --card-ice-depth: oklch(91.9% 0.0239 209.8deg);
    --card-ice-facet: oklch(98.45% 0.005 165.01deg);
    --card-ink: oklch(34.54% 0.0403 233.17deg);
    position: relative;
    inline-size: var(--card-width);
    aspect-ratio: 330 / 488;
    cursor: grab;
    touch-action: pinch-zoom;
  }
  .dragging .card {
    cursor: grabbing;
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
    pointer-events: none;
    inset: calc(8 * var(--u));
    border-radius: calc(8 * var(--u));
    box-shadow:
      0 calc(10 * var(--u)) calc(14 * var(--u)) oklch(20% 0.05 240deg / 30%),
      0 calc(26 * var(--u)) calc(44 * var(--u)) oklch(20% 0.05 240deg / 32%);
    transform: translateZ(calc(-45 * var(--u)));
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      cursor: default;
      touch-action: auto;
    }
  }
</style>
