<script lang="ts">
  import { goto } from "$app/navigation";
  import {
    workFrameTransitionName,
    workTitleTransitionName,
  } from "../../works/view-transition";
  import type { AdjacentWorks, Work } from "../../works/works";
  import WorkLinkList from "./work-link-list.svelte";
  import WorkPager from "./work-pager.svelte";
  import WorkRepoCard from "./work-repo-card.svelte";
  import WorkSlideCard from "./work-slide-card.svelte";
  import WorkSpecs from "./work-specs.svelte";

  let { work, adjacent }: { work: Work; adjacent: AdjacentWorks } = $props();

  function isEditableTarget(target: EventTarget | null): boolean {
    const element = target as Partial<HTMLElement> | null;
    return (
      element?.isContentEditable === true ||
      element?.matches?.("input, textarea, select") === true
    );
  }

  function handleKeydown(event: KeyboardEvent) {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      void goto("/works");
    } else if (event.key === "ArrowLeft" && adjacent.previous) {
      event.preventDefault();
      void goto(`/works/${adjacent.previous.slug}`);
    } else if (event.key === "ArrowRight" && adjacent.next) {
      event.preventDefault();
      void goto(`/works/${adjacent.next.slug}`);
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<main class="detail">
  <a class="back" href="/works">← 作ったものへ</a>
  <figure
    class="exhibit"
    style:background-image={`url("${work.image.src}")`}
    style:view-transition-name={workFrameTransitionName}
  >
    {#key work.slug}
      <picture>
        {#if work.image.animatedSrc}
          <source
            media="(prefers-reduced-motion: no-preference)"
            srcset={work.image.animatedSrc}
            type="image/webp"
          />
        {/if}
        <img
          alt={work.image.alt}
          decoding="async"
          height={work.image.height}
          src={work.image.src}
          width={work.image.width}
        />
      </picture>
    {/key}
  </figure>
  <div class="body">
    <p class="meta">
      <span class="year">{work.year}</span>
      {#if work.status === "アーカイブ"}
        <span class="archive-label">アーカイブ</span>
      {/if}
    </p>
    <h1 class="title" style:view-transition-name={workTitleTransitionName}>
      {work.title}
    </h1>
    {#if work.reading}
      <p class="reading">{work.reading}</p>
    {/if}
    <p class="lead">{work.summary}</p>
    <div class="story">
      {#each work.description as paragraph, paragraphIndex (paragraphIndex)}
        <p>
          {#each paragraph as part, partIndex (partIndex)}
            {#if typeof part === "string"}
              {part}
            {:else}
              <a href={part.href}>{part.label}</a>
            {/if}
          {/each}
        </p>
      {/each}
    </div>
    {#if work.slide}
      <WorkSlideCard slide={work.slide} />
    {/if}
    <WorkSpecs {work} />
    <WorkLinkList links={work.links} />
    {#if work.repo}
      <WorkRepoCard repo={work.repo} />
    {/if}
    <WorkPager {adjacent} />
  </div>
</main>

<style>
  @layer components {
    .detail {
      inline-size: min(64rem, calc(100% - 2.5rem));
      padding-block-end: 4rem;
      margin-inline: auto;
    }

    .back {
      display: inline-flex;
      gap: 0.4rem;
      align-items: center;
      min-block-size: 2.75rem;
      font-size: 0.82rem;
      letter-spacing: 0.06em;
      color: var(--works-muted);
      text-decoration: none;
    }

    .back:hover {
      color: var(--home-accent);
    }

    .back:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    .exhibit {
      max-inline-size: 52rem;
      margin: 1.25rem auto 0;
      overflow: clip;
      background: var(--works-mat);
      background-position: center;
      background-size: cover;
      border: 1px solid var(--home-nav-border);
      border-radius: 2px;
    }

    .exhibit picture {
      display: block;
    }

    .exhibit img {
      display: block;
      inline-size: 100%;
      block-size: auto;
    }

    .body {
      max-inline-size: 40rem;
      margin: 3rem auto 0;
    }

    .meta {
      display: flex;
      gap: 0.75rem;
      align-items: baseline;
      margin: 0;
      font-size: 0.75rem;
      letter-spacing: 0.16em;
      color: var(--works-muted);
      font-variant-numeric: tabular-nums;
    }

    .year {
      letter-spacing: 0.08em;
    }

    .archive-label {
      padding: 0.15em 0.6em;
      margin-inline-start: auto;
      font-size: 0.72rem;
      font-weight: 500;
      letter-spacing: 0.04em;
      color: var(--home-accent);
      background: color-mix(
        in oklch,
        var(--home-accent) 14%,
        var(--home-nav-background)
      );
      border: 1px solid color-mix(in oklch, var(--home-accent) 42%, transparent);
      border-radius: 999px;
    }

    .title {
      margin: 0.625rem 0 0;
      font-size: clamp(2rem, 1.5rem + 2vw, 3.2rem);
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: -0.04em;
    }

    .reading {
      margin: 0.4rem 0 0;
      font-size: 0.85rem;
      letter-spacing: 0.08em;
      color: var(--works-muted);
    }

    .lead {
      margin: 1.25rem 0 0;
      font-size: 1rem;
      line-height: 1.85;
    }

    .story p {
      margin: 1rem 0 0;
      font-size: 0.92rem;
      line-height: 1.8;
    }

    .story p:first-child {
      margin-block-start: 1.25rem;
    }

    .story a {
      color: var(--home-accent);
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }

    .story a:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    @media (width <= 700px) {
      .body {
        margin-block-start: 2.25rem;
      }
    }
  }
</style>
