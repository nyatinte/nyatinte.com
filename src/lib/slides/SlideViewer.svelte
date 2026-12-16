<script lang="ts">
  import "@fontsource/noto-sans-jp/300.css";
  import "@fontsource/noto-sans-jp/400.css";
  import "@fontsource/noto-sans-jp/700.css";
  import "./tokens.css";
  import "./viewer.css";
  import "./layouts.css";
  import { flushSync, onMount, type Component } from "svelte";
  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import type { SlideTheme } from "./decks";
  import { moveSlidePosition, type SlideDirection } from "./navigation";

  let {
    component: Deck,
    theme,
    title,
  }: { component: Component; theme: SlideTheme; title: string } = $props();

  let viewport: HTMLDivElement | undefined = $state();
  let stage: HTMLDivElement | undefined = $state();
  let scale = $state(1);
  let stepCounts: Array<number> = $state([]);
  let requestedStep = $state(0);
  const total = $derived(stepCounts.length);
  let requestedPage = $state(readPageParam(page.url.searchParams.get("page")));
  let fullscreen = $state(false);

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
    if (slide.dataset.layout !== "flow") {
      return 0;
    }
    return Math.max(slide.querySelectorAll(":scope > ul > li").length - 1, 0);
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      prefersReducedMotion() ||
      typeof document.startViewTransition !== "function"
    ) {
      apply();
      return;
    }
    document.startViewTransition(() => {
      flushSync(apply);
    });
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
    void replaceState(url, page.state);
  });
</script>

<svelte:head>
  <title>{title} | nyatinte.com</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} onresize={updateScale} />
<svelte:document onfullscreenchange={onFullscreenChange} />

<div class="slide-viewer" bind:this={viewport} data-theme={theme}>
  <div
    class="slide-stage"
    bind:this={stage}
    style:transform={`scale(${scale})`}
  >
    <Deck />
  </div>
  {#if !fullscreen}
    <button
      aria-label="フルスクリーンで表示"
      class="slide-fullscreen-button"
      onclick={() => void toggleFullscreen()}
      type="button">全画面</button
    >
  {/if}
</div>
