import {
  createPenguinMotion,
  formatBodyTransform,
  formatEyes,
  formatFaceTransform,
  formatHatTransform,
  type PenguinPose,
} from "../search/log-search-penguin-motion";
import type { SearchStatus } from "../search/types";

export interface PenguinController {
  destroy: () => void;
  setStatus: (status: SearchStatus) => void;
  squish: () => void;
}

const eyeId = "log-search-penguin-eye";
const cheekId = "log-search-penguin-cheek";

const penguinMarkup = `<svg class="penguin-svg" height="56" viewBox="0 0 120 120" width="56" xmlns="http://www.w3.org/2000/svg"><defs><rect id="${eyeId}" fill="#1a1b1e" height="12.6" rx="3.3" width="6.6" x="-3.3" y="-6.3"></rect><ellipse id="${cheekId}" fill="#ffb8c6" rx="4.05" ry="3"></ellipse></defs><g data-penguin-body><circle class="penguin-body" cx="60" cy="75.5" fill="#2c2b30" r="38"></circle><g data-penguin-face><path d="M -0.4 -17 C -4.5 -17 -6.1 -24.2 -12.7 -24.2 C -21.6 -24.2 -27.8 -13.9 -27.8 -0.9 C -27.8 14.9 -16.6 25.6 0.4 25.6 C 17 25.6 27.7 15 27.7 -0.6 C 27.7 -14.1 21 -24.7 11.9 -24.7 C 5.3 -24.7 3.8 -17 -0.4 -17 Z" fill="#fffefc"></path><use href="#${cheekId}" x="-16.9" y="3.5"></use><use href="#${cheekId}" transform="translate(19.2 1.9) scale(0.95 0.96)"></use><use data-penguin-eye-left href="#${eyeId}"></use><use data-penguin-eye-right href="#${eyeId}"></use><path data-penguin-wink d="M -3.2 1.2 Q 0 -3.4 3.2 1.2" fill="none" stroke="#1a1b1e" stroke-linecap="round" stroke-width="2.4" transform="translate(11.45 -7.3)"></path></g></g><g data-penguin-hat><circle cx="54.4" cy="13.6" fill="#4172c2" r="9.5"></circle><path d="M 27.6 41 C 28 26.2 45.2 15.8 55.6 15.8 C 66.2 15.8 83.4 26.2 84.4 41 Z" fill="#3f70c1"></path><path d="M 23.3 51.5 C 22.8 47.2 23.7 42 26.3 39.2 C 34.7 36.4 45.3 33.5 56.3 33.5 C 67.3 33.5 77.9 36.4 86.3 39.2 C 88.9 42 89.8 47.2 89.3 51.5 C 89.1 53.6 87.7 54.5 86.1 53.8 C 77.3 48.5 67.3 47 56.3 47 C 45.3 47 35.3 48.5 26.5 53.8 C 24.9 54.5 23.5 53.6 23.3 51.5 Z" fill="#3062b5"></path><path d="M 30.3 39.7 L 30.3 50 M 38.8 37.4 L 38.8 47 M 47.3 35.9 L 47.3 45.6 M 56.3 35.3 L 56.3 45.2 M 65.3 35.9 L 65.3 45.6 M 73.8 37.4 L 73.8 47 M 82.3 39.7 L 82.3 50" fill="none" stroke="#25529f" stroke-linecap="round" stroke-width="1.2"></path></g></svg>`;

function modeForStatus(status: SearchStatus) {
  return status === "loading" ? "think" : "idle";
}

function expressionForStatus(status: SearchStatus) {
  return status === "empty" ? "concern" : "natural";
}

export function createPenguin(container: HTMLElement): PenguinController {
  container.innerHTML = penguinMarkup;
  const svg = container.querySelector("svg");
  const bodyGroup = container.querySelector("[data-penguin-body]");
  const faceGroup = container.querySelector("[data-penguin-face]");
  const hatGroup = container.querySelector("[data-penguin-hat]");
  const leftEye = container.querySelector("[data-penguin-eye-left]");
  const rightEye = container.querySelector("[data-penguin-eye-right]");
  const winkArc = container.querySelector("[data-penguin-wink]");

  const reducedMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;
  let status: SearchStatus = "idle";
  const motion = createPenguinMotion(
    modeForStatus(status),
    expressionForStatus(status),
  );
  let pose: PenguinPose = reducedMotion
    ? motion.sampleStatic()
    : motion.sample(0);
  let inView = true;
  let clock = 0;
  let lastTimestamp: number | null = null;
  let frameId = 0;

  function render() {
    bodyGroup?.setAttribute("transform", formatBodyTransform(pose));
    faceGroup?.setAttribute("transform", formatFaceTransform(pose));
    hatGroup?.setAttribute("transform", formatHatTransform(pose));
    const eyes = formatEyes(pose);
    leftEye?.setAttribute("transform", eyes.left);
    rightEye?.setAttribute("transform", eyes.right);
    rightEye?.setAttribute("display", eyes.winkArc ? "none" : "inline");
    winkArc?.setAttribute("display", eyes.winkArc ? "inline" : "none");
  }

  function canAnimate() {
    return !reducedMotion && !document.hidden && inView;
  }

  function stopLoop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastTimestamp = null;
  }

  function tick(timestamp: number) {
    frameId = 0;
    if (!canAnimate()) {
      lastTimestamp = null;
      return;
    }
    if (lastTimestamp !== null) {
      clock += Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
    }
    lastTimestamp = timestamp;
    pose = motion.sample(clock);
    render();
    frameId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (!canAnimate()) {
      stopLoop();
      if (reducedMotion) {
        pose = motion.sampleStatic();
        render();
      }
      return;
    }
    if (frameId === 0) {
      lastTimestamp = null;
      frameId = requestAnimationFrame(tick);
    }
  }

  const controller = new AbortController();
  const { signal } = controller;

  const onMotionChange = () => {
    reducedMotion = reducedMotionQuery.matches;
    if (reducedMotion) {
      motion.syncStatus(status, clock);
    }
    syncLoop();
  };
  reducedMotionQuery.addEventListener("change", onMotionChange, { signal });

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? false;
    syncLoop();
  });
  if (svg) {
    observer.observe(svg);
  }
  document.addEventListener("visibilitychange", syncLoop, { signal });

  render();
  syncLoop();

  return {
    destroy() {
      controller.abort();
      observer.disconnect();
      stopLoop();
    },
    setStatus(next: SearchStatus) {
      status = next;
      if (reducedMotion) {
        motion.syncStatus(next, clock);
        pose = motion.sampleStatic();
        render();
        return;
      }
      motion.setStatus(next, clock);
    },
    squish() {
      if (reducedMotion) {
        return;
      }
      motion.triggerSquish(clock);
      syncLoop();
    },
  };
}
