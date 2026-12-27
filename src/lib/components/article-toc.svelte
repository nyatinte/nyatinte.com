<script lang="ts">
  import { onMount } from "svelte";
  import type { TocHeading } from "../log/toc";
  import { getActiveHeadingId } from "../log/toc-visibility";
  import ArticleTocMobile from "./article-toc-mobile.svelte";

  let { headings }: { headings: Array<TocHeading> } = $props();
  let active = $state("");

  onMount(() => {
    let frame = 0;
    const update = () => {
      if (frame) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        const positions = headings.flatMap((heading) => {
          const element = document.getElementById(heading.id);
          return element
            ? [{ id: heading.id, top: element.getBoundingClientRect().top }]
            : [];
        });
        active = getActiveHeadingId({
          headingPositions: positions,
          viewportHeight: window.innerHeight,
        });
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      cancelAnimationFrame(frame);
    };
  });
</script>

<nav aria-label="目次" class="toc">
  <h2>目次</h2>
  {#each headings as heading (heading.id)}
    <a
      aria-current={active === heading.id ? "location" : undefined}
      href="#{heading.id}"
      class:nested={heading.depth === 3}>{heading.title}</a
    >
  {/each}
</nav>
<ArticleTocMobile {active} {headings} />

<style>
  .toc {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .toc h2 {
    margin: 0 0 0.5rem;
    font-size: 0.9rem;
  }
  .toc a {
    display: block;
    padding: 0.25rem 0;
    font-size: 0.82rem;
    line-height: 1.4;
    color: inherit;
    text-decoration: none;
  }
  .toc a.nested {
    padding-inline-start: 0.8rem;
    font-size: 0.75rem;
  }
  .toc a[aria-current="location"] {
    color: var(--home-accent);
  }
  @media (width >= 1150px) {
    .toc {
      position: sticky;
      top: 2rem;
      display: block;
      grid-row: 2;
      grid-column: 3;
      align-self: start;
      width: auto;
      height: auto;
      max-height: calc(100vh - 4rem);
      padding-inline-start: 1rem;
      overflow: auto;
      border-inline-start: 1px solid var(--home-nav-border);
      clip-path: none;
    }
  }
</style>
