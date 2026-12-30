<script lang="ts">
  import {
    workCatalogTransitionName,
    workFrameTransitionName,
    workTitleTransitionName,
  } from "../../works/view-transition";
  import type { Work } from "../../works/works";
  import { worksTransitionSlugState } from "../../works/works-transition.svelte";

  let { priority = false, work }: { priority?: boolean; work: Work } = $props();

  const isActive = $derived(worksTransitionSlugState() === work.slug);
  let animating = $state(false);
  const imageSrc = $derived(
    animating && work.image.animatedSrc
      ? work.image.animatedSrc
      : work.image.src,
  );

  function startAnimation() {
    if (
      work.image.animatedSrc &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      animating = true;
    }
  }

  function stopAnimation() {
    animating = false;
  }
</script>

<a
  class="work-card"
  href={`/works/${work.slug}`}
  onfocusin={startAnimation}
  onfocusout={stopAnimation}
  onpointerenter={startAnimation}
  onpointerleave={stopAnimation}
>
  <span
    class="frame"
    style:view-transition-name={isActive ? workFrameTransitionName : undefined}
  >
    <img
      alt={work.image.alt}
      decoding="async"
      height={work.image.height}
      loading={priority ? "eager" : "lazy"}
      src={imageSrc}
      style:object-position={work.image.position}
      width={work.image.width}
    />
  </span>
  <span class="placard">
    <span class="meta">
      <span
        class="catalog"
        style:view-transition-name={isActive
          ? workCatalogTransitionName
          : undefined}
      >
        {work.catalogNo}
      </span>
      <span class="year">{work.year}</span>
      {#if work.status === "アーカイブ"}
        <span class="archive-label">アーカイブ</span>
      {/if}
    </span>
    <span
      class="title"
      style:view-transition-name={isActive
        ? workTitleTransitionName
        : undefined}
    >
      {work.title}
    </span>
    <span class="summary">{work.summary}</span>
  </span>
</a>

<style>
  @layer components {
    .work-card {
      display: block;
      color: inherit;
      text-decoration: none;
      border-radius: 2px;
      outline: 1px solid transparent;
      outline-offset: 6px;
      transition: outline-color 420ms cubic-bezier(0.2, 0, 0, 1);
    }

    .work-card:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    .frame {
      display: block;
      aspect-ratio: 4 / 3;
      overflow: clip;
      background: var(--works-mat);
      border: 1px solid var(--home-nav-border);
      border-radius: 2px;
    }

    .frame img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      transition: transform 420ms cubic-bezier(0.2, 0, 0, 1);
    }

    .placard {
      display: block;
      padding-block-start: 0.9rem;
    }

    .meta {
      display: flex;
      gap: 0.625rem;
      align-items: baseline;
      min-block-size: 1.5rem;
      font-size: 0.72rem;
      letter-spacing: 0.14em;
      color: var(--works-muted);
      font-variant-numeric: tabular-nums;
    }

    .catalog {
      transition: transform 420ms cubic-bezier(0.2, 0, 0, 1);
    }

    .year {
      letter-spacing: 0.08em;
    }

    .archive-label {
      padding: 0.1em 0.45em;
      margin-inline-start: auto;
      font-size: 0.7rem;
      color: var(--works-muted);
      border: 1px solid var(--home-nav-border);
      border-radius: 2px;
    }

    .title {
      position: relative;
      display: inline-block;
      margin-block-start: 0.45rem;
      font-size: 1.0625rem;
      font-weight: 600;
      line-height: 1.35;
      letter-spacing: -0.01em;
    }

    .title::after {
      position: absolute;
      inset-inline: 0;
      inset-block-end: -2px;
      block-size: 1px;
      content: "";
      background: var(--home-accent);
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 420ms cubic-bezier(0.2, 0, 0, 1);
    }

    .summary {
      display: -webkit-box;
      margin-block-start: 0.45rem;
      overflow: hidden;
      font-size: 0.84rem;
      line-height: 1.7;
      color: var(--works-muted);
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
    }

    @media (hover: hover) {
      .work-card:hover {
        outline-color: var(--home-nav-border);
      }

      .work-card:hover .frame img {
        transform: scale(1.015);
      }

      .work-card:hover .title::after {
        transform: scaleX(1);
      }

      .work-card:hover .catalog {
        transform: translateY(-1px);
      }
    }

    .work-card:focus-visible .frame img {
      transform: scale(1.015);
    }

    @media (prefers-reduced-motion: reduce) {
      .work-card,
      .catalog,
      .title::after,
      .frame img {
        transition: none;
      }

      .work-card:hover .frame img,
      .work-card:focus-visible .frame img,
      .catalog {
        transform: none;
      }
    }
  }
</style>
