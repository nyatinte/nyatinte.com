<script lang="ts">
  import type { Snippet } from "svelte";
  import LogDate from "./log-date.svelte";

  let {
    date,
    dateSuffix,
    children,
  }: { date: string; dateSuffix?: string; children: Snippet } = $props();
</script>

<li class="timeline-item">
  <div class="timeline-date">
    <LogDate {date} />
    {#if dateSuffix}<span class="timeline-date-suffix">{dateSuffix}</span>{/if}
  </div>
  <div class="timeline-content">
    {@render children()}
  </div>
</li>

<style>
  .timeline-item {
    position: relative;
    min-inline-size: 0;
    padding-block-end: 2rem;
  }
  .timeline-item:last-child {
    padding-block-end: 0;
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
  .timeline-date {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.3rem;
    align-items: baseline;
    min-inline-size: 0;
    margin-block-end: 0.35rem;
    font-size: 0.9rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .timeline-date :global(.date) {
    font-size: inherit;
  }
  .timeline-date-suffix {
    opacity: 0.72;
  }
  @media (width < 641px) {
    .timeline-item {
      --timeline-dot-size: 0.8rem;
      --timeline-dot-top: 0.36rem;
      --timeline-line-width: 2px;
      --timeline-rail-gap: 1.1rem;
      padding-inline-start: calc(
        var(--timeline-dot-size) + var(--timeline-rail-gap)
      );
    }
    .timeline-item::before {
      position: absolute;
      inset-block: 0;
      inset-inline-start: calc(
        (var(--timeline-dot-size) - var(--timeline-line-width)) / 2
      );
      inline-size: var(--timeline-line-width);
      content: "";
      background: var(--home-nav-border);
    }
    .timeline-item:last-child::before {
      inset-block-end: auto;
      block-size: calc(var(--timeline-dot-top) + var(--timeline-dot-size) / 2);
    }
    .timeline-item::after {
      position: absolute;
      inset-block-start: var(--timeline-dot-top);
      inset-inline-start: 0;
      z-index: 2;
      inline-size: var(--timeline-dot-size);
      block-size: var(--timeline-dot-size);
      content: "";
      background: var(--home-accent);
      border: 2px solid var(--home-background);
      border-radius: 50%;
      box-shadow: 0 0 0 3px
        color-mix(in oklab, var(--home-accent) 18%, transparent);
    }
    .timeline-date {
      inline-size: fit-content;
      margin-block-end: 0.42rem;
      padding: 0.16rem 0.55rem;
      color: color-mix(
        in oklab,
        var(--home-foreground) 72%,
        var(--home-accent)
      );
      font-size: 0.76rem;
      font-weight: 700;
      line-height: 1.4;
      letter-spacing: 0.01em;
      background: color-mix(
        in oklab,
        var(--home-accent) 13%,
        var(--home-background)
      );
      border: 1px solid color-mix(in oklab, var(--home-accent) 32%, transparent);
      border-radius: 999px;
    }
  }
  @media (width >= 641px) {
    .timeline-item {
      display: grid;
      grid-template-columns: 12rem minmax(0, 1fr);
      padding-block-end: 0;
    }
    .timeline-item::before {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 12rem;
      inline-size: 1px;
      content: "";
      background: var(--home-nav-border);
    }
    .timeline-date {
      position: sticky;
      inset-block-start: 1.5rem;
      align-self: start;
      justify-content: flex-end;
      margin-block-end: 0;
      padding-inline-end: 0.75rem;
      text-align: end;
    }
    .timeline-content {
      padding-block-end: 2.25rem;
      padding-inline-start: 1.25rem;
    }
    .timeline-item:last-child > .timeline-content {
      padding-block-end: 0;
    }
  }
</style>
