import { onPageLoad } from "./page-lifecycle";

const HOVER_ANGLE = 8;
const DRAG_ANGLE = 20;
const FOLLOW = { damping: 0.9, stiffness: 0.4 };
const SETTLE = { damping: 0.42, stiffness: 0.09 };
const PRECISION = 0.01;
const MAX_FRAME_MS = 1000 / 30;

interface SpringFeel {
  damping: number;
  stiffness: number;
}

interface Axis {
  current: number;
  last: number;
  target: number;
}

function createAxis(): Axis {
  return { current: 0, last: 0, target: 0 };
}

function tickAxis(axis: Axis, dt: number, stiffness: number, damping: number) {
  const delta = axis.target - axis.current;
  const velocity = (axis.current - axis.last) / (dt || 1 / 60);
  const spring = stiffness * delta;
  const damper = damping * velocity;
  const step = (velocity + (spring - damper)) * dt;
  const settled = Math.abs(step) < PRECISION && Math.abs(delta) < PRECISION;
  axis.last = axis.current;
  axis.current = settled ? axis.target : axis.current + step;
  return settled;
}

function bindNewYearCard() {
  const stage = document.querySelector<HTMLElement>(".new-year .stage");
  const pose = document.querySelector<HTMLElement>(".new-year .pose");
  if (!stage || !pose) {
    return;
  }

  const reducedMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;

  const xAxis = createAxis();
  const yAxis = createAxis();
  let grip: {
    clientX: number;
    clientY: number;
    x: number;
    y: number;
  } | null = null;
  let damping = SETTLE.damping;
  let stiffness = SETTLE.stiffness;
  let lastTime = 0;
  let frame = 0;

  function apply() {
    pose?.style.setProperty("--tilt-x", `${xAxis.current}deg`);
    pose?.style.setProperty("--tilt-y", `${yAxis.current}deg`);
    pose?.style.setProperty("--shine", `${50 + yAxis.current * 2.5}%`);
  }

  function loop(now: number) {
    frame = 0;
    const elapsed = Math.min(now - lastTime, MAX_FRAME_MS);
    const dt = (elapsed * 60) / 1000;
    const settledX = tickAxis(xAxis, dt, stiffness, damping);
    const settledY = tickAxis(yAxis, dt, stiffness, damping);
    lastTime = now;
    apply();
    if (!(settledX && settledY)) {
      frame = requestAnimationFrame(loop);
    }
  }

  function steer(x: number, y: number, feel: SpringFeel) {
    damping = feel.damping;
    stiffness = feel.stiffness;
    xAxis.target = x;
    yAxis.target = y;
    if (frame === 0) {
      lastTime = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  function grab(event: PointerEvent) {
    if (
      reducedMotion ||
      event.button !== 0 ||
      !event.isPrimary ||
      event.target === event.currentTarget
    ) {
      return;
    }
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    grip = {
      clientX: event.clientX,
      clientY: event.clientY,
      x: xAxis.current,
      y: yAxis.current,
    };
    stage?.classList.add("dragging");
  }

  function follow(event: PointerEvent) {
    if (reducedMotion || !event.isPrimary) {
      return;
    }
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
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
    stage?.classList.remove("dragging");
    steer(0, 0, SETTLE);
  }

  const controller = new AbortController();
  const { signal } = controller;
  reducedMotionQuery.addEventListener(
    "change",
    () => {
      reducedMotion = reducedMotionQuery.matches;
    },
    { signal },
  );

  stage.addEventListener("pointerdown", grab, { signal });
  stage.addEventListener("pointermove", follow, { signal });
  stage.addEventListener("pointerleave", release, { signal });
  stage.addEventListener("lostpointercapture", release, { signal });

  return () => {
    controller.abort();
    if (frame !== 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}

export function startNewYearCard() {
  onPageLoad(bindNewYearCard);
}
