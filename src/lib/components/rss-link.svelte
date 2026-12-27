<script lang="ts">
  import rss from "@tabler/icons/outline/rss.svg?url";
  import { logRssPath } from "../log/constants";

  let { subdued = false }: { subdued?: boolean } = $props();
</script>

<a
  class="rss"
  class:subdued
  data-sveltekit-preload-data="off"
  data-sveltekit-reload
  href={logRssPath}
  type="application/rss+xml"
  style:--rss-icon={`url("${rss}")`}
>
  <span aria-hidden="true" class="icon"></span>
  <span>RSS で購読</span>
</a>

<style>
  .rss {
    display: inline-flex;
    gap: 0.45rem;
    align-items: center;
    min-block-size: 2.75rem;
    padding: 0.375rem 0.75rem;
    font-size: 0.85rem;
    color: inherit;
    text-decoration: none;
    background: var(--home-nav-background);
    border: 1px solid var(--home-nav-border);
    border-radius: 0.35rem;
  }

  .rss:hover {
    background: var(--home-nav-current);
  }

  .rss:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 4px;
  }

  .rss.subdued {
    color: color-mix(
      in oklch,
      var(--home-foreground) 78%,
      var(--home-background)
    );
    background: transparent;
    border-color: transparent;
  }

  .rss.subdued:hover {
    text-decoration: underline;
    text-underline-offset: 0.2em;
    color: var(--home-foreground);
    background: transparent;
  }

  .rss.subdued:focus-visible {
    color: var(--home-foreground);
  }

  .icon {
    inline-size: 0.875rem;
    block-size: 0.875rem;
    background-color: currentcolor;
    mask-image: var(--rss-icon);
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }
</style>
