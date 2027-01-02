import { moveSlidePosition, type SlideDirection } from "../slides/navigation";

const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;
const PAGE_FADE_DURATION_MS = 500;
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function isNode(target: EventTarget | null): target is Node {
  return target !== null && "nodeType" in target;
}

function isElement(target: EventTarget | null): target is Element {
  return isNode(target) && target.nodeType === Node.ELEMENT_NODE;
}

function readPageParam(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function countSteps(slide: HTMLElement) {
  const stepCards = slide.querySelectorAll("[data-step-card]");
  if (stepCards.length > 0) {
    return Math.max(stepCards.length - 1, 0);
  }
  if (slide.dataset.layout === "sequence") {
    return slide.querySelectorAll(".sequence-message").length;
  }
  if (slide.dataset.layout !== "flow") {
    return 0;
  }
  return Math.max(slide.querySelectorAll(":scope > ul > li").length - 1, 0);
}

function updateSequence(slide: HTMLElement, activeStep: number | null) {
  const container = slide.querySelector<HTMLElement>(".sequence");
  if (container) {
    if (activeStep === null) {
      delete container.dataset.step;
    } else {
      container.dataset.step = String(activeStep);
    }
  }
  const messages = slide.querySelectorAll<HTMLElement>(".sequence-message");
  for (const [index, message] of messages.entries()) {
    if (activeStep === null) {
      delete message.dataset.state;
      continue;
    }
    message.dataset.state =
      index < activeStep - 1
        ? "done"
        : index === activeStep - 1
          ? "current"
          : "todo";
  }
}

function updateFlow(slide: HTMLElement, activeStep: number | null) {
  const list = slide.querySelector<HTMLElement>(":scope > ul");
  if (!list) {
    return;
  }
  const items = [...list.querySelectorAll<HTMLElement>(":scope > li")];
  if (activeStep === null) {
    delete list.dataset.step;
    for (const item of items) {
      delete item.dataset.state;
    }
    return;
  }
  list.dataset.step = String(activeStep);
  for (const [index, item] of items.entries()) {
    item.dataset.state =
      index < activeStep ? "done" : index === activeStep ? "current" : "todo";
  }
  const current = items[activeStep];
  if (current) {
    list.style.setProperty(
      "--flow-token-x",
      `${current.offsetLeft + current.offsetWidth}px`,
    );
    list.style.setProperty("--flow-token-y", `${current.offsetTop}px`);
  }
}

function restoreImageSource(image: HTMLImageElement) {
  const deferred = image.dataset.src;
  if (deferred === undefined) {
    return;
  }
  image.src = deferred;
  delete image.dataset.src;
}

function restoreSources(video: HTMLVideoElement) {
  const deferred = video.dataset.src;
  if (deferred === undefined) {
    return;
  }
  video.src = deferred;
  delete video.dataset.src;
  const poster = video.dataset.poster;
  if (poster !== undefined) {
    video.poster = poster;
    delete video.dataset.poster;
  }
  for (const source of video.querySelectorAll<HTMLSourceElement>("source")) {
    const sourceSrc = source.dataset.src;
    if (sourceSrc !== undefined) {
      source.src = sourceSrc;
      delete source.dataset.src;
    }
  }
  video.preload = "metadata";
  video.load();
}

export function initSlideViewer() {
  const root = document.querySelector<HTMLElement>(".slide-viewer");
  const stageElement = root?.querySelector<HTMLElement>(".slide-stage");
  if (!root || !stageElement) {
    return () => undefined;
  }
  const viewer = root;
  const stage = stageElement;
  const button = viewer.querySelector<HTMLButtonElement>(
    ".slide-fullscreen-button",
  );
  const fade = viewer.querySelector<HTMLDivElement>(".slide-page-fade");
  const deckId = viewer.dataset.deckId ?? "";
  const motion = window.matchMedia(reducedMotionQuery);
  const slides = [...stage.querySelectorAll<HTMLElement>(".slide")];
  const stepCounts = slides.map(countSteps);
  const controller = new AbortController();
  const { signal } = controller;
  let requestedPage = readPageParam(
    new URL(window.location.href).searchParams.get("page"),
  );
  let requestedStep = 0;
  let fadeTimer = 0;

  function currentPage() {
    const total = stepCounts.length;
    return total === 0 ? 1 : Math.min(Math.max(requestedPage, 1), total);
  }

  function currentStep() {
    return Math.min(requestedStep, stepCounts[currentPage() - 1] ?? 0);
  }

  function updateScale() {
    const scale = Math.min(
      window.innerWidth / STAGE_WIDTH,
      window.innerHeight / STAGE_HEIGHT,
    );
    stage.style.setProperty("transform", `scale(${scale})`);
  }

  function startVideo(video: HTMLVideoElement) {
    video.controls = motion.matches;
    if (motion.matches) {
      video.pause();
      return;
    }
    video.currentTime = 0;
    void video.play().catch(() => undefined);
  }

  function syncPageParam(page: number) {
    if (stepCounts.length === 0) {
      return;
    }
    const url = new URL(window.location.href);
    const value = String(page);
    if (url.searchParams.get("page") === value) {
      return;
    }
    url.searchParams.set("page", value);
    window.history.replaceState(window.history.state, "", url);
  }

  function restoreNeighbourSources(page: number) {
    const first = Math.max(page - 2, 0);
    const last = Math.min(page, slides.length - 1);
    for (let index = first; index <= last; index += 1) {
      const slide = slides[index];
      if (!slide) {
        continue;
      }
      for (const video of slide.querySelectorAll<HTMLVideoElement>("video")) {
        restoreSources(video);
      }
      for (const image of slide.querySelectorAll<HTMLImageElement>(
        "img[data-src]",
      )) {
        restoreImageSource(image);
      }
    }
  }

  function applySlideState(page: number) {
    const step = currentStep();
    for (const [index, slide] of slides.entries()) {
      const active = index === page - 1;
      if (active) {
        slide.dataset.active = "true";
      } else {
        delete slide.dataset.active;
      }
      if (slide.dataset.layout === "flow") {
        updateFlow(slide, active ? step : null);
      }
      if (slide.dataset.layout === "sequence") {
        updateSequence(slide, active ? step : null);
      }
      const stepCards = [
        ...slide.querySelectorAll<HTMLElement>("[data-step-card]"),
      ];
      if (stepCards.length > 0) {
        const activeIndex = active ? Math.min(step, stepCards.length - 1) : -1;
        for (const [cardIndex, card] of stepCards.entries()) {
          card.dataset.active = cardIndex === activeIndex ? "true" : "false";
          const video = card.querySelector<HTMLVideoElement>("video");
          if (video) {
            if (cardIndex === activeIndex) {
              startVideo(video);
            } else {
              video.pause();
            }
          }
        }
      }
    }
  }

  function applyDetachedVideos(page: number) {
    for (const [index, slide] of slides.entries()) {
      const active = index === page - 1;
      for (const video of slide.querySelectorAll<HTMLVideoElement>("video")) {
        if (video.closest("[data-step-card]")) {
          continue;
        }
        if (!active) {
          video.pause();
          continue;
        }
        if (video.dataset.manual !== undefined) {
          continue;
        }
        startVideo(video);
      }
    }
  }

  function apply(restartDetachedVideos: boolean) {
    const page = currentPage();
    restoreNeighbourSources(page);
    applySlideState(page);
    if (restartDetachedVideos) {
      applyDetachedVideos(page);
    }
    syncPageParam(page);
  }

  function showPageFade() {
    if (!fade) {
      return;
    }
    fade.hidden = false;
    window.clearTimeout(fadeTimer);
    fadeTimer = window.setTimeout(() => {
      fade.hidden = true;
    }, PAGE_FADE_DURATION_MS);
  }

  function go(direction: SlideDirection) {
    if (stepCounts.length === 0) {
      return;
    }
    const page = currentPage();
    const next = moveSlidePosition(
      { page, step: currentStep() },
      direction,
      stepCounts,
    );
    const advance = () => {
      requestedPage = next.page;
      requestedStep = next.step;
      apply(next.page !== page);
    };
    if (
      next.page === page ||
      motion.matches ||
      typeof document.startViewTransition !== "function"
    ) {
      advance();
      return;
    }
    if (deckId === "pogostuck") {
      const fadeNext = stage.querySelector(
        '.slide[data-active="true"] .pg-fade-after',
      );
      advance();
      if (fadeNext) {
        showPageFade();
      }
      return;
    }
    const transition = document.startViewTransition(advance);
    transition.ready.catch(() => undefined);
    transition.finished.catch(() => undefined);
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await viewer.requestFullscreen();
  }

  function onFullscreenChange() {
    if (button) {
      button.hidden = document.fullscreenElement !== null;
    }
    updateScale();
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (
      event.key === " " &&
      isElement(event.target) &&
      event.target.matches("video[controls]")
    ) {
      return;
    }
    if (
      event.key === "ArrowRight" ||
      event.key === "PageDown" ||
      (event.key === " " && !event.shiftKey)
    ) {
      event.preventDefault();
      go(1);
      return;
    }
    if (
      event.key === "ArrowLeft" ||
      event.key === "PageUp" ||
      (event.key === " " && event.shiftKey)
    ) {
      event.preventDefault();
      go(-1);
      return;
    }
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      void toggleFullscreen();
    }
  }

  function onWindowClick(event: MouseEvent) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }
    if (!isNode(event.target) || !viewer.contains(event.target)) {
      return;
    }
    if (
      isElement(event.target) &&
      event.target.closest("a, button, video[controls]")
    ) {
      return;
    }
    if (window.getSelection()?.toString()) {
      return;
    }
    go(1);
  }

  function onMotionChange() {
    apply(true);
  }

  function onFullscreenClick() {
    void toggleFullscreen();
  }

  window.addEventListener("keydown", onKeydown, { signal });
  window.addEventListener("click", onWindowClick, { signal });
  window.addEventListener("resize", updateScale, { signal });
  document.addEventListener("fullscreenchange", onFullscreenChange, { signal });
  motion.addEventListener("change", onMotionChange, { signal });
  button?.addEventListener("click", onFullscreenClick, { signal });

  updateScale();
  apply(true);

  return () => {
    controller.abort();
    window.clearTimeout(fadeTimer);
  };
}
