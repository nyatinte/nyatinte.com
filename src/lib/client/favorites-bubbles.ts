import {
  DRAG_LIMIT_PX,
  dampedPull,
  exceedsDragThreshold,
  isSettled,
  nudgeTarget,
  stepSpring,
} from "../favorites/bubble-motion";
import type { MotionState, Point } from "../favorites/bubble-motion";
import {
  registerFavoriteListOrbTransition,
  type OrbTransitionBubble,
} from "../favorites/orb-transition";
import { packBubbles } from "../favorites/pack-bubbles";
import type { BubbleLayout } from "../favorites/pack-bubbles";
import { onPageLoad } from "./page-lifecycle";

const sceneSelector = ".scene";
const bubbleSelector = "a.bubble";
const orbSelector = ".orb";
const imageSelector = "img";
const labelSelector = ".label";
const labelAboveClass = "label-above";
const draggingClass = "dragging";
const dragXProperty = "--drag-x";
const dragYProperty = "--drag-y";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const sizesBreakpoint = "(min-width: 872px)";
const sizesSceneWidthPx = 832;

interface BubbleElements {
  anchor: HTMLAnchorElement;
  image: HTMLImageElement;
  label: HTMLElement;
  orb: HTMLElement;
  slug: string;
}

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

function collectBubbles(scene: HTMLElement): Array<BubbleElements> | null {
  const bubbles: Array<BubbleElements> = [];
  for (const anchor of scene.querySelectorAll<HTMLAnchorElement>(
    bubbleSelector,
  )) {
    const orb = anchor.querySelector<HTMLElement>(orbSelector);
    const image = anchor.querySelector<HTMLImageElement>(imageSelector);
    const label = anchor.querySelector<HTMLElement>(labelSelector);
    if (orb === null || image === null || label === null) {
      return null;
    }
    const href = anchor.getAttribute("href") ?? "";
    bubbles.push({
      anchor,
      image,
      label,
      orb,
      slug: href.slice(href.lastIndexOf("/") + 1),
    });
  }
  return bubbles;
}

function bindFavoritesBubbles(): (() => void) | undefined {
  const found = document.querySelector<HTMLElement>(sceneSelector);
  if (found === null) {
    return;
  }
  const collected = collectBubbles(found);
  if (collected === null || collected.length === 0) {
    return;
  }
  const scene: HTMLElement = found;
  const bubbles: Array<BubbleElements> = collected;

  const titles = bubbles.map((bubble) => bubble.label.textContent ?? "");
  const offsets: Array<MotionState> = bubbles.map(() => ({
    vx: 0,
    vy: 0,
    x: 0,
    y: 0,
  }));
  const appliedOffsets: Array<Point> = bubbles.map(() => ({
    x: Number.NaN,
    y: Number.NaN,
  }));
  let targets: Array<Point> = bubbles.map(() => ({ x: 0, y: 0 }));
  let layout: BubbleLayout = { bubbles: [], height: 0 };
  let draggingIndex = -1;
  let drag: DragState | null = null;
  let suppressClick = false;
  let suppressTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let lastTime = 0;
  let lastWidth = -1;

  function applyOffset(index: number, offset: MotionState): void {
    const applied = appliedOffsets[index];
    if (applied.x === offset.x && applied.y === offset.y) {
      return;
    }
    applied.x = offset.x;
    applied.y = offset.y;
    const style = bubbles[index].anchor.style;
    style.setProperty(dragXProperty, `${offset.x}px`);
    style.setProperty(dragYProperty, `${offset.y}px`);
  }

  function applyLayout(next: BubbleLayout): void {
    layout = next;
    scene.style.aspectRatio = `100 / ${next.height}`;
    next.bubbles.forEach((bubble, index) => {
      const element = bubbles[index];
      element.anchor.style.left = `${bubble.x}%`;
      element.anchor.style.top = `${(bubble.y / next.height) * 100}%`;
      element.anchor.style.width = `${bubble.size}%`;
      element.anchor.classList.toggle(labelAboveClass, bubble.labelAbove);
      element.image.sizes = `${sizesBreakpoint} ${Math.round((bubble.size / 100) * sizesSceneWidthPx)}px, ${bubble.size}vw`;
    });
  }

  function updateWidth(width: number): void {
    if (width === lastWidth) {
      return;
    }
    lastWidth = width;
    applyLayout(packBubbles(bubbles.length, width, titles));
  }

  function startLoop(): void {
    if (frame === 0) {
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(time: number): void {
    frame = 0;
    const dt = lastTime === 0 ? 1 / 60 : (time - lastTime) / 1000;
    lastTime = time;
    let moving = false;
    for (let index = 0; index < offsets.length; index += 1) {
      const next = stepSpring(offsets[index], targets[index], dt);
      offsets[index] = next;
      applyOffset(index, next);
      if (!isSettled(next, targets[index])) {
        moving = true;
      }
    }
    if (moving) {
      frame = requestAnimationFrame(tick);
      return;
    }
    for (let index = 0; index < offsets.length; index += 1) {
      const settled: MotionState = { ...targets[index], vx: 0, vy: 0 };
      offsets[index] = settled;
      applyOffset(index, settled);
    }
  }

  function sceneCenters(sceneRect: DOMRect): Array<Point> {
    return layout.bubbles.map((bubble) => ({
      x:
        sceneRect.left + ((bubble.x + bubble.size / 2) / 100) * sceneRect.width,
      y:
        sceneRect.top +
        ((bubble.y + bubble.size / 2) / layout.height) * sceneRect.height,
    }));
  }

  function handlePointerDown(event: PointerEvent, index: number): void {
    if (
      drag !== null ||
      event.button !== 0 ||
      matchMedia(reducedMotionQuery).matches
    ) {
      return;
    }
    if (suppressTimer !== undefined) {
      clearTimeout(suppressTimer);
      suppressTimer = undefined;
    }
    const element = bubbles[index].anchor;
    const orbRect = bubbles[index].orb.getBoundingClientRect();
    const sceneRect = scene.getBoundingClientRect();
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

  function handlePointerMove(event: PointerEvent): void {
    if (drag === null || event.pointerId !== drag.pointerId) {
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
      bubbles[drag.index].anchor.classList.add(draggingClass);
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

  function release(event: PointerEvent): void {
    if (drag === null || event.pointerId !== drag.pointerId) {
      return;
    }
    const current = drag;
    drag = null;
    if (current.dragging) {
      draggingIndex = -1;
      bubbles[current.index].anchor.classList.remove(draggingClass);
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

  function handleLostPointerCapture(event: PointerEvent): void {
    if (event.target === event.currentTarget) {
      release(event);
    }
  }

  function handleClick(event: MouseEvent): void {
    if (suppressClick) {
      event.preventDefault();
      suppressClick = false;
    }
  }

  const controller = new AbortController();
  const { signal } = controller;

  bubbles.forEach((bubble, index) => {
    bubble.anchor.addEventListener(
      "pointerdown",
      (event) => {
        handlePointerDown(event, index);
      },
      { signal },
    );
    bubble.anchor.addEventListener("pointermove", handlePointerMove, {
      signal,
    });
    bubble.anchor.addEventListener("pointerup", release, { signal });
    bubble.anchor.addEventListener("pointercancel", release, { signal });
    bubble.anchor.addEventListener(
      "lostpointercapture",
      handleLostPointerCapture,
      {
        signal,
      },
    );
    bubble.anchor.addEventListener("click", handleClick, {
      capture: true,
      signal,
    });
  });

  const observer = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry !== undefined) {
      updateWidth(entry.contentRect.width);
    }
  });
  observer.observe(scene);
  updateWidth(scene.getBoundingClientRect().width);

  const transitionBubbles: Array<OrbTransitionBubble> = bubbles.map(
    (bubble, index) => ({
      atRest: () =>
        draggingIndex !== index &&
        offsets[index].x === 0 &&
        offsets[index].y === 0,
      orb: bubble.orb,
      slug: bubble.slug,
    }),
  );
  const unregisterOrbTransition =
    registerFavoriteListOrbTransition(transitionBubbles);

  return () => {
    controller.abort();
    observer.disconnect();
    unregisterOrbTransition();
    if (frame !== 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (suppressTimer !== undefined) {
      clearTimeout(suppressTimer);
      suppressTimer = undefined;
    }
  };
}

export function initFavoritesBubbles(): void {
  onPageLoad(bindFavoritesBubbles);
}
