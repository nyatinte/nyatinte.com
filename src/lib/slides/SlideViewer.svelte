<script lang="ts">
  import "@fontsource/noto-sans-jp/300.css";
  import "@fontsource/noto-sans-jp/400.css";
  import "@fontsource/noto-sans-jp/700.css";
  import "./tokens.css";
  import "./viewer.css";
  import "./layouts.css";
  import { onMount, type Component } from "svelte";
  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";

  let { component: Deck, title }: { component: Component; title: string } =
    $props();

  let viewport: HTMLDivElement | undefined = $state();
  let stage: HTMLDivElement | undefined = $state();
  let scale = $state(1);
  let total = $state(0);
  let requestedPage = $state(readPageParam(page.url.searchParams.get("page")));
  let fullscreen = $state(false);

  const currentPage = $derived(
    total === 0 ? 1 : Math.min(Math.max(requestedPage, 1), total),
  );

  function readPageParam(value: string | null) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  }

  function updateScale() {
    scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  }

  function go(delta: number) {
    if (total === 0) {
      return;
    }
    requestedPage = Math.min(Math.max(currentPage + delta, 1), total);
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
    total = slides.length;
    for (const [index, slide] of slides.entries()) {
      if (index === currentPage - 1) {
        slide.dataset.active = "true";
      } else {
        delete slide.dataset.active;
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

<div class="slide-viewer" bind:this={viewport}>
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
