<script lang="ts">
  import arrowLeft from "@tabler/icons/outline/arrow-left.svg?url";
  import { afterNavigate } from "$app/navigation";

  let { heading, title }: { heading?: HTMLElement; title: string } = $props();

  let visible = $state(false);
  let intersecting = false;
  let above = false;
  let suppressed = false;

  $effect(() => {
    if (!heading) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      above = entry.boundingClientRect.top < 0;
      if (intersecting) {
        suppressed = false;
      }
      visible = !suppressed && !intersecting && above;
    });
    observer.observe(heading);
    return () => {
      observer.disconnect();
      visible = false;
    };
  });

  afterNavigate((navigation) => {
    if (navigation.type === "enter") {
      return;
    }
    suppressed = true;
    visible = false;
  });

  function settle() {
    suppressed = false;
    visible = !intersecting && above;
  }
</script>

<svelte:window onscrollend={settle} />

<div
  class="mini-header"
  data-visible={visible ? "" : undefined}
  inert={!visible || undefined}
>
  <div class="article-columns">
    <div class="inner">
      <a class="back" href="/log">
        <span
          aria-hidden="true"
          class="icon"
          style:mask-image={`url("${arrowLeft}")`}
        ></span>
        <span>ログ</span>
      </a>
      <span class="title">{title}</span>
    </div>
  </div>
</div>

<style>
  @layer components {
    .mini-header {
      position: fixed;
      inset: 0 0 auto;
      z-index: 3;
      block-size: 3rem;
      view-transition-name: article-mini-header;
      color: var(--home-foreground);
      background: color-mix(in oklch, var(--home-background) 82%, transparent);
      border-block-end: 1px solid var(--home-nav-border);
      backdrop-filter: blur(12px);
      opacity: 0;
      visibility: hidden;
      transform: translateY(-100%);
      transition:
        opacity 160ms ease,
        transform 160ms ease,
        visibility 0s linear 160ms;
    }
    .mini-header[data-visible] {
      opacity: 1;
      visibility: visible;
      transform: none;
      transition:
        opacity 160ms ease,
        transform 160ms ease;
    }
    .inner {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      grid-column: 2;
      block-size: 3rem;
      min-inline-size: 0;
    }
    .back {
      display: inline-flex;
      flex: none;
      gap: 0.25rem;
      align-items: center;
      justify-content: center;
      min-inline-size: 2.75rem;
      min-block-size: 2.75rem;
      padding-inline: 0.5rem;
      margin-inline-start: -0.5rem;
      font-size: 0.82rem;
      color: inherit;
      text-decoration: none;
      border-radius: 999px;
    }
    .back:hover,
    .back:focus-visible {
      background: var(--home-nav-current);
    }
    .back:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 2px;
    }
    .icon {
      flex: none;
      inline-size: 1rem;
      block-size: 1rem;
      background: currentcolor;
      mask-repeat: no-repeat;
      mask-position: center;
      mask-size: contain;
    }
    .title {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      font-size: 0.82rem;
      font-weight: 500;
      line-height: 1.4;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (height <= 420px) and (width >= 500px) {
      .mini-header {
        display: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .mini-header,
      .mini-header[data-visible] {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      .mini-header {
        background: Canvas;
        border-block-end-color: CanvasText;
      }
      .icon {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
  }
</style>
