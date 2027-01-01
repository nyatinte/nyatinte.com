<script lang="ts">
  import { Spring, prefersReducedMotion } from "svelte/motion";
  import NewYearCardScene from "./new-year-card-scene.svelte";

  let { label }: { label: string } = $props();

  const HOVER_ANGLE = 8;
  const DRAG_ANGLE = 18;
  const EDGE_DEPTHS = [-19, -17, -15, -13, -11, -9, -7, -5, -3, -1, 1];

  const tilt = new Spring({ x: 0, y: 0 }, { damping: 0.42, stiffness: 0.09 });
  let dragging = $state(false);
  let paused = $state(false);

  function ratio(position: number, start: number, size: number) {
    return Math.tanh(((position - start) / size) * 2 - 1);
  }

  function follow(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (paused || prefersReducedMotion.current) {
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const limit = dragging ? DRAG_ANGLE : HOVER_ANGLE;
    tilt.target = {
      x: -ratio(event.clientY, box.top, box.height) * limit,
      y: ratio(event.clientX, box.left, box.width) * limit,
    };
  }

  function grab(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (
      paused ||
      prefersReducedMotion.current ||
      event.button !== 0 ||
      !event.isPrimary
    ) {
      return;
    }
    dragging = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    follow(event);
  }

  function release() {
    dragging = false;
    if (paused) {
      return;
    }
    tilt.target = { x: 0, y: 0 };
  }

  function togglePause() {
    paused = !paused;
    if (paused) {
      void tilt.set(tilt.current, { instant: true });
    }
  }
</script>

<div class="new-year" class:paused>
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
      class="float"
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
  <button aria-pressed={paused} onclick={togglePause} type="button"
    >動きを止める</button
  >
</div>

<style>
  .new-year {
    --card-width: min(92cqi, 32rem, 60svh);
    --u: calc(var(--card-width) / 330);
    margin-block: 1rem 2rem;
    text-align: center;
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
  .paused .stage {
    cursor: default;
  }
  .float,
  .card {
    transform-style: preserve-3d;
  }
  .float {
    transform: rotateX(2deg) rotateY(-5deg);
  }
  .card {
    position: relative;
    inline-size: var(--card-width);
    aspect-ratio: 330 / 488;
    color-scheme: light;
    transform: rotateX(var(--tilt-x)) rotateY(var(--tilt-y));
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
    transform: rotateX(var(--tilt-x)) rotateY(var(--tilt-y))
      translateZ(calc(-45 * var(--u)));
  }
  button {
    min-block-size: 2.75rem;
    padding-inline: 1rem;
    font: inherit;
    font-size: 0.82rem;
    color: inherit;
    cursor: pointer;
    background: transparent;
    border: 1px solid var(--home-nav-border);
    border-radius: 999px;
  }
  button[aria-pressed="true"] {
    background: var(--home-nav-current);
  }
  button:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 4px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .float {
      animation: float 9s ease-in-out infinite alternate;
    }
    .paused .float {
      animation-play-state: paused;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .stage {
      cursor: default;
    }
    button {
      display: none;
    }
  }
  @keyframes float {
    from {
      transform: translateY(3px) rotateX(1deg) rotateY(-5deg);
    }
    to {
      transform: translateY(-5px) rotateX(-1deg) rotateY(3deg);
    }
  }
</style>
