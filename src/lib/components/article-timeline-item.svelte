<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<li class="timeline-item">
  <div class="timeline-content">
    {@render children()}
  </div>
</li>

<style>
  .timeline-item {
    --timeline-dot-size: 0.75rem;
    --timeline-dot-top: 0.35rem;
    --timeline-line-width: 2px;
    --timeline-rail-gap: 1rem;
    position: relative;
    min-inline-size: 0;
    padding-block-end: 2rem;
    padding-inline-start: calc(
      var(--timeline-dot-size) + var(--timeline-rail-gap)
    );
  }
  .timeline-item:last-child {
    padding-block-end: 0;
  }
  .timeline-item::before {
    position: absolute;
    inset-block-start: var(--timeline-dot-top);
    inset-inline-start: 0;
    z-index: 1;
    inline-size: var(--timeline-dot-size);
    block-size: var(--timeline-dot-size);
    content: "";
    background: var(--home-accent);
    border-radius: 50%;
  }
  .timeline-item::after {
    position: absolute;
    inset-block: calc(var(--timeline-dot-top) + var(--timeline-dot-size) / 2)
      calc(-1 * (var(--timeline-dot-top) + var(--timeline-dot-size) / 2));
    inset-inline-start: calc(
      (var(--timeline-dot-size) - var(--timeline-line-width)) / 2
    );
    z-index: 0;
    inline-size: var(--timeline-line-width);
    content: "";
    background: var(--home-nav-border);
  }
  .timeline-item:last-child::after {
    display: none;
  }
  .timeline-content {
    min-inline-size: 0;
    max-inline-size: 100%;
    overflow-wrap: break-word;
  }
  .timeline-content > :global(h3:first-child) {
    margin-block-start: 0;
  }
  .timeline-content > :global(:last-child) {
    margin-block-end: 0;
  }
  .timeline-content :global(ul) {
    padding-inline-start: 1.25rem;
  }
  .timeline-content :global(.x-post) {
    max-inline-size: 100%;
  }
  @media (width <= 540px) {
    .timeline-item {
      --timeline-dot-size: 0.65rem;
      --timeline-rail-gap: 0.75rem;
      padding-block-end: 1.75rem;
    }
  }
</style>
