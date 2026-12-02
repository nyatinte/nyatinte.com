<script lang="ts">
  import { navigating } from "$app/state";
  import {
    createNavigationProgressVisibility,
    shouldShowNavigationProgress,
  } from "../navigation-progress";

  const progressMessage = "ページを読み込み中";
  const pending = $derived(shouldShowNavigationProgress(navigating));
  let visible = $state(false);
  const visibility = createNavigationProgressVisibility((next) => {
    visible = next;
  });

  $effect(() => {
    visibility.sync(pending);
    return () => {
      visibility.dispose();
    };
  });
</script>

{#if visible}
  <div aria-hidden="true" class="navigation-progress">
    <span class="navigation-progress-bar"></span>
  </div>
{/if}
<p aria-live="polite" class="navigation-progress-status" role="status">
  {visible ? progressMessage : ""}
</p>

<style>
  .navigation-progress {
    position: fixed;
    inset: 0 0 auto;
    z-index: 3;
    block-size: 2px;
    overflow: hidden;
    pointer-events: none;
  }
  .navigation-progress-bar {
    display: block;
    block-size: 100%;
    background: var(--home-accent);
    animation: navigation-progress-pulse 1.1s ease-in-out infinite;
  }
  .navigation-progress-status {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    white-space: nowrap;
    clip-path: inset(50%);
  }
  @keyframes navigation-progress-pulse {
    50% {
      opacity: 0.55;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .navigation-progress-bar {
      animation: none;
    }
  }
  @media (forced-colors: active) {
    .navigation-progress-bar {
      background: CanvasText;
    }
  }
</style>
