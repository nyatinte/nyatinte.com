<script lang="ts">
  import "@fontsource-variable/noto-sans-jp";
  import "./tokens.css";
  import "./viewer.css";
  import "./layouts.css";
  import "./pogostuck.css";
  import "./nextjs-mcp-debug.css";
  import "./llm-type-safe-tips.css";
  import { flushSync, onMount, type Component } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { moveSlidePosition, type SlideDirection } from "./navigation";

  let {
    component: Deck,
    deckId = "",
  }: { component: Component; deckId?: string } = $props();

  let viewport: HTMLDivElement | undefined = $state();
  let stage: HTMLDivElement | undefined = $state();
  let scale = $state(1);
  let stepCounts: Array<number> = $state([]);
  let requestedStep = $state(0);
  const total = $derived(stepCounts.length);
  let requestedPage = $state(readPageParam(page.url.searchParams.get("page")));
  let fullscreen = $state(false);
  let pageFade = $state(false);

  const currentPage = $derived(
    total === 0 ? 1 : Math.min(Math.max(requestedPage, 1), total),
  );
  const currentStep = $derived(
    Math.min(requestedStep, stepCounts[currentPage - 1] ?? 0),
  );

  function readPageParam(value: string | null) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  }

  function updateScale() {
    scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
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

  function startVideo(video: HTMLVideoElement) {
    video.controls = prefersReducedMotion.current;
    if (prefersReducedMotion.current) {
      video.pause();
      return;
    }
    video.currentTime = 0;
    void video.play().catch(() => {});
  }

  function restoreVideoSource(video: HTMLVideoElement) {
    const src = video.dataset.src;
    const poster = video.dataset.poster;
    const sources = [
      ...video.querySelectorAll<HTMLSourceElement>("source[data-src]"),
    ];
    if (src === undefined && poster === undefined && sources.length === 0) {
      return;
    }
    if (src !== undefined) {
      video.src = src;
      delete video.dataset.src;
    }
    if (poster !== undefined) {
      video.poster = poster;
      delete video.dataset.poster;
    }
    for (const source of sources) {
      const sourceSrc = source.dataset.src;
      if (sourceSrc !== undefined) {
        source.src = sourceSrc;
        delete source.dataset.src;
      }
    }
    video.preload = "metadata";
    video.load();
  }

  function restoreNeighbourSources(page: number) {
    if (!stage) {
      return;
    }
    const slides = [...stage.querySelectorAll<HTMLElement>(".slide")];
    for (const [index, slide] of slides.entries()) {
      if (index < page - 2 || index > page) {
        continue;
      }
      for (const image of slide.querySelectorAll<HTMLImageElement>(
        "img[data-src]",
      )) {
        const src = image.dataset.src;
        if (src !== undefined) {
          image.src = src;
          delete image.dataset.src;
        }
      }
      for (const video of slide.querySelectorAll<HTMLVideoElement>("video")) {
        restoreVideoSource(video);
      }
    }
  }

  function go(direction: SlideDirection) {
    if (total === 0) {
      return;
    }
    const next = moveSlidePosition(
      { page: currentPage, step: currentStep },
      direction,
      stepCounts,
    );
    const apply = () => {
      requestedPage = next.page;
      requestedStep = next.step;
    };
    if (
      next.page === currentPage ||
      prefersReducedMotion.current ||
      typeof document.startViewTransition !== "function"
    ) {
      apply();
      return;
    }
    if (deckId === "pogostuck") {
      const fadeNext = stage?.querySelector(
        '.slide[data-active="true"] .pg-fade-after',
      );
      apply();
      if (fadeNext) {
        pageFade = true;
        window.setTimeout(() => {
          pageFade = false;
        }, 500);
      }
      return;
    }
    const transition = document.startViewTransition(() => {
      flushSync(apply);
    });
    transition.ready.catch(() => undefined);
    transition.finished.catch(() => undefined);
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

  async function toggleFullscreen() {
    if (!viewport) {
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await viewport.requestFullscreen();
  }

  function onFullscreenChange() {
    fullscreen = document.fullscreenElement !== null;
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

  function isNode(target: EventTarget | null): target is Node {
    return target !== null && "nodeType" in target;
  }

  function isElement(target: EventTarget | null): target is Element {
    return isNode(target) && target.nodeType === Node.ELEMENT_NODE;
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
    if (
      !viewport ||
      !isNode(event.target) ||
      !viewport.contains(event.target)
    ) {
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

  onMount(() => {
    updateScale();
  });

  $effect(() => {
    if (!stage) {
      return;
    }
    const slides = [...stage.querySelectorAll<HTMLElement>(".slide")];
    stepCounts = slides.map(countSteps);
  });

  $effect(() => {
    restoreNeighbourSources(currentPage);
  });

  $effect(() => {
    if (!stage) {
      return;
    }
    const slides = [...stage.querySelectorAll<HTMLElement>(".slide")];
    for (const [index, slide] of slides.entries()) {
      const active = index === currentPage - 1;
      if (active) {
        slide.dataset.active = "true";
      } else {
        delete slide.dataset.active;
      }
      if (slide.dataset.layout === "flow") {
        updateFlow(slide, active ? currentStep : null);
      }
      if (slide.dataset.layout === "sequence") {
        updateSequence(slide, active ? currentStep : null);
      }
      const stepCards = [
        ...slide.querySelectorAll<HTMLElement>("[data-step-card]"),
      ];
      if (stepCards.length > 0) {
        const activeIndex = active
          ? Math.min(currentStep, stepCards.length - 1)
          : -1;
        for (const [index, card] of stepCards.entries()) {
          card.dataset.active = index === activeIndex ? "true" : "false";
          const video = card.querySelector<HTMLVideoElement>("video");
          if (video) {
            if (index === activeIndex) {
              startVideo(video);
            } else {
              video.pause();
            }
          }
        }
      }
    }
  });

  $effect(() => {
    if (!stage) {
      return;
    }
    const slides = [...stage.querySelectorAll<HTMLElement>(".slide")];
    for (const [index, slide] of slides.entries()) {
      const active = index === currentPage - 1;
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
  });

  $effect(() => {
    if (total === 0) {
      return;
    }
    const url = new URL(window.location.href);
    const value = String(currentPage);
    if (url.searchParams.get("page") === value) {
      return;
    }
    url.searchParams.set("page", value);
    void goto(url, { replace: true, shallow: true, state: page.state });
  });
</script>

<svelte:window
  onclick={onWindowClick}
  onkeydown={onKeydown}
  onresize={updateScale}
/>
<svelte:document onfullscreenchange={onFullscreenChange} />

<div class="slide-viewer" bind:this={viewport}>
  <div
    class="slide-stage"
    bind:this={stage}
    style:transform={`scale(${scale})`}
  >
    <Deck />
  </div>
  {#if pageFade}
    <div class="slide-page-fade" aria-hidden="true"></div>
  {/if}
  {#if !fullscreen}
    <button
      aria-label="フルスクリーンで表示"
      class="slide-fullscreen-button"
      onclick={() => void toggleFullscreen()}
      type="button">全画面</button
    >
  {/if}
</div>
