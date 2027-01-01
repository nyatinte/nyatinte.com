<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { packBubbles } from "../../favorites/pack-bubbles";
  import type { Favorite } from "../../favorites/favorites";
  import {
    DRAG_LIMIT_PX,
    dampedPull,
    exceedsDragThreshold,
    isSettled,
    nudgeTarget,
    stepSpring,
  } from "../../favorites/bubble-motion";
  import type { MotionState, Point } from "../../favorites/bubble-motion";
  import { orbTransitionSlug } from "../../favorites/orb-transition.svelte";
  import { bubbleOrbTransitionName } from "../../favorites/view-transition";
  import { favoriteImageSrcSet } from "../../favorites/image-variants";

  let { favorites }: { favorites: Array<Favorite> } = $props();

  let scene = $state<HTMLElement>();
  let sceneWidth = $state(
    typeof window === "undefined"
      ? 350
      : Math.min(52 * 16, window.innerWidth - 2.5 * 16),
  );
  const layout = $derived(
    packBubbles(
      favorites.length,
      sceneWidth,
      favorites.map((favorite) => favorite.title),
    ),
  );
  let offsets = $state<Array<MotionState>>(
    untrack(() => favorites.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }))),
  );
  let targets: Array<Point> = untrack(() =>
    favorites.map(() => ({ x: 0, y: 0 })),
  );
  let draggingIndex = $state(-1);

  interface DragState {
    centers: Array<Point>;
    diameters: Array<number>;
    dragging: boolean;
    element: HTMLAnchorElement;
    index: number;
    limit: number;
    pointerId: number;
    startX: number;
    startY: number;
  }

  let drag: DragState | null = null;
  let suppressClick = false;
  let suppressTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let lastTime = 0;

  $effect(() => {
    if (!scene) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      sceneWidth = entry.contentRect.width;
    });
    observer.observe(scene);
    sceneWidth = scene.getBoundingClientRect().width;
    return () => observer.disconnect();
  });

  function startLoop() {
    if (frame === 0) {
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(time: number) {
    frame = 0;
    const dt = lastTime === 0 ? 1 / 60 : (time - lastTime) / 1000;
    lastTime = time;
    let moving = false;
    for (let index = 0; index < offsets.length; index += 1) {
      const next = stepSpring(offsets[index], targets[index], dt);
      offsets[index] = next;
      if (!isSettled(next, targets[index])) {
        moving = true;
      }
    }
    if (moving) {
      frame = requestAnimationFrame(tick);
      return;
    }
    offsets = offsets.map((_, index) => ({ ...targets[index], vx: 0, vy: 0 }));
  }

  function sceneCenters(sceneRect: DOMRect) {
    return layout.bubbles.map((bubble) => ({
      x:
        sceneRect.left + ((bubble.x + bubble.size / 2) / 100) * sceneRect.width,
      y:
        sceneRect.top +
        ((bubble.y + bubble.size / 2) / layout.height) * sceneRect.height,
    }));
  }

  function handlePointerDown(event: PointerEvent, index: number) {
    if (
      drag ||
      event.button !== 0 ||
      !scene ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    if (suppressTimer !== undefined) {
      clearTimeout(suppressTimer);
      suppressTimer = undefined;
    }
    const element = event.currentTarget as HTMLAnchorElement;
    const orb = element.querySelector<HTMLElement>(".orb");
    if (!orb) {
      return;
    }
    const sceneRect = scene.getBoundingClientRect();
    const orbRect = orb.getBoundingClientRect();
    const limit = Math.min(
      DRAG_LIMIT_PX,
      orbRect.left,
      document.documentElement.clientWidth - orbRect.right,
    );
    drag = {
      centers: sceneCenters(sceneRect),
      diameters: layout.bubbles.map(
        (bubble) => (bubble.size / 100) * sceneRect.width,
      ),
      dragging: false,
      element,
      index,
      limit: Math.max(0, limit),
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    suppressClick = false;
  }

  function handlePointerMove(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.dragging) {
      if (!exceedsDragThreshold(dx, dy)) {
        return;
      }
      drag.dragging = true;
      suppressClick = true;
      draggingIndex = drag.index;
      drag.element.setPointerCapture(event.pointerId);
    }
    const pull = dampedPull(dx, dy, drag.limit);
    targets[drag.index] = pull;
    const draggedCenter = {
      x: drag.centers[drag.index].x + pull.x,
      y: drag.centers[drag.index].y + pull.y,
    };
    for (let index = 0; index < targets.length; index += 1) {
      if (index !== drag.index) {
        targets[index] = nudgeTarget(
          drag.centers[index],
          draggedCenter,
          pull,
          drag.diameters[drag.index],
        );
      }
    }
    startLoop();
  }

  function release(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    const current = drag;
    drag = null;
    if (current.dragging) {
      draggingIndex = -1;
      if (current.element.hasPointerCapture(current.pointerId)) {
        current.element.releasePointerCapture(current.pointerId);
      }
      if (event.type === "pointercancel") {
        suppressClick = false;
      } else {
        if (suppressTimer !== undefined) {
          clearTimeout(suppressTimer);
        }
        suppressTimer = setTimeout(() => {
          suppressClick = false;
          suppressTimer = undefined;
        }, 0);
      }
    } else {
      suppressClick = false;
    }
    targets = targets.map(() => ({ x: 0, y: 0 }));
    startLoop();
  }

  function handleClick(event: MouseEvent) {
    if (suppressClick) {
      event.preventDefault();
      suppressClick = false;
    }
  }

  onDestroy(() => {
    if (frame !== 0) {
      cancelAnimationFrame(frame);
    }
    if (suppressTimer !== undefined) {
      clearTimeout(suppressTimer);
    }
  });
</script>

<div
  class="scene"
  bind:this={scene}
  style:aspect-ratio={`100 / ${layout.height}`}
>
  {#each favorites as favorite, index (favorite.slug)}
    {@const bubble = layout.bubbles[index]}
    {@const driftSeconds = 12 + (index / favorites.length) * 7.5}
    <a
      class="bubble"
      class:dragging={draggingIndex === index}
      class:label-above={bubble.labelAbove}
      href={`/favorites/${favorite.slug}`}
      style:left={`${bubble.x}%`}
      style:top={`${(bubble.y / layout.height) * 100}%`}
      style:width={`${bubble.size}%`}
      style:--bubble-delay={`${((-driftSeconds * index) / favorites.length).toFixed(2)}s`}
      style:--bubble-duration={`${driftSeconds.toFixed(2)}s`}
      style:--drag-x={`${offsets[index].x}px`}
      style:--drag-y={`${offsets[index].y}px`}
      onpointerdown={(event) => handlePointerDown(event, index)}
      onpointermove={handlePointerMove}
      onpointerup={release}
      onpointercancel={release}
      onlostpointercapture={(event) => {
        if (event.target === event.currentTarget) {
          release(event);
        }
      }}
      onclickcapture={handleClick}
    >
      <span
        class="orb"
        style:view-transition-name={bubbleOrbTransitionName(
          favorite.slug,
          orbTransitionSlug(),
          draggingIndex !== index &&
            offsets[index].x === 0 &&
            offsets[index].y === 0,
        )}
      >
        <img
          alt={favorite.image.alt}
          decoding="async"
          draggable="false"
          height={favorite.image.height}
          sizes={`(min-width: 872px) ${Math.round((bubble.size / 100) * 832)}px, ${bubble.size}vw`}
          src={favorite.image.src}
          srcset={favoriteImageSrcSet(favorite.image)}
          width={favorite.image.width}
        />
      </span>
      <span class="label">{favorite.title}</span>
    </a>
  {/each}
</div>

<style>
  .scene {
    position: relative;
    inline-size: 100%;
    overflow: visible;
    container-type: inline-size;
  }

  .bubble {
    position: absolute;
    color: inherit;
    text-decoration: none;
    -webkit-user-drag: none;
    user-select: none;
    touch-action: pan-y;
    translate: var(--drag-x, 0) var(--drag-y, 0);

    --bubble-drift: clamp(4px, 2.2%, 6px);
    animation: bubble-drift var(--bubble-duration, 15s) linear infinite;
    animation-delay: var(--bubble-delay, 0s);
    will-change: transform, translate;
  }

  .orb {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    overflow: hidden;
    background:
      radial-gradient(
        circle at 30% 25%,
        rgb(255 255 255 / 45%),
        transparent 62%
      ),
      linear-gradient(180deg, var(--home-far-ice), var(--home-glacier));
    border: 1px solid var(--home-nav-border);
    border-radius: 50%;
  }

  .orb img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    transition: transform 180ms ease;
  }

  .label {
    position: absolute;
    top: 100%;
    display: -webkit-box;
    inline-size: 100%;
    padding-block-start: 0.25rem;
    overflow: hidden;
    font-size: clamp(0.68rem, 2.8cqw, 0.9rem);
    font-weight: 600;
    line-height: 1.2;
    color: var(--home-foreground);
    text-align: center;
    text-wrap: balance;
    line-break: strict;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .label-above .label {
    top: auto;
    bottom: 100%;
    padding-block: 0 0.25rem;
  }

  .bubble:hover .orb img {
    transform: scale(1.04);
  }

  .bubble:hover,
  .bubble:active,
  .bubble:focus-visible,
  .bubble.dragging {
    animation-play-state: paused;
  }

  .bubble.dragging .orb img {
    transform: none;
  }

  .bubble:focus-visible {
    outline: none;
  }

  .bubble:focus-visible .orb {
    outline: 2px solid currentcolor;
    outline-offset: 3px;
  }

  @keyframes bubble-drift {
    0%,
    100% {
      transform: translate3d(0, calc(-1 * var(--bubble-drift)), 0);
    }

    12.5% {
      transform: translate3d(
        calc(0.7071 * var(--bubble-drift)),
        calc(-0.7071 * var(--bubble-drift)),
        0
      );
    }

    25% {
      transform: translate3d(var(--bubble-drift), 0, 0);
    }

    37.5% {
      transform: translate3d(
        calc(0.7071 * var(--bubble-drift)),
        calc(0.7071 * var(--bubble-drift)),
        0
      );
    }

    50% {
      transform: translate3d(0, var(--bubble-drift), 0);
    }

    62.5% {
      transform: translate3d(
        calc(-0.7071 * var(--bubble-drift)),
        calc(0.7071 * var(--bubble-drift)),
        0
      );
    }

    75% {
      transform: translate3d(calc(-1 * var(--bubble-drift)), 0, 0);
    }

    87.5% {
      transform: translate3d(
        calc(-0.7071 * var(--bubble-drift)),
        calc(-0.7071 * var(--bubble-drift)),
        0
      );
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bubble {
      animation: none;
      touch-action: auto;
    }

    .orb img {
      transition: none;
    }

    .bubble:hover .orb img {
      transform: none;
    }
  }
</style>
