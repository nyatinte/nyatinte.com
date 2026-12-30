<script lang="ts">
  import PageMeta from "../../lib/components/page-meta.svelte";
  import WorkCard from "../../lib/components/works/work-card.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const title = "作ったもの | nyatinte.com";
  const exhibitCount = $derived(
    `${String(data.works.length).padStart(2, "0")} EXHIBITS`,
  );
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.description}
  image={data.image}
  {title}
/>

<main class="works">
  <header class="head">
    <div>
      <h1>作ったもの</h1>
      <p class="lead">{data.description}</p>
    </div>
    <span class="count">{exhibitCount}</span>
  </header>
  <div class="gallery">
    {#each data.works as work, index (work.slug)}
      <WorkCard priority={index < 3} {work} />
    {/each}
  </div>
</main>

<style>
  @layer components {
    .works {
      width: min(64rem, calc(100% - 2.5rem));
      padding-block-end: 4.5rem;
      margin-inline: auto;
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: 1.5rem 2rem;
      align-items: flex-end;
      justify-content: space-between;
      margin-block-end: 3.5rem;
    }

    h1 {
      margin: 0;
      font-size: clamp(2.5rem, 2rem + 2vw, 4rem);
      font-weight: 400;
      line-height: 1.05;
      letter-spacing: -0.05em;
    }

    .lead {
      margin: 0.875rem 0 0;
      font-size: 0.95rem;
      line-height: 1.7;
      color: var(--works-muted);
    }

    .count {
      font-size: 0.72rem;
      letter-spacing: 0.16em;
      color: var(--works-muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .gallery {
      display: flex;
      flex-wrap: wrap;
      gap: 3.5rem 2.25rem;
      align-items: flex-start;
      justify-content: flex-start;
    }

    .gallery > :global(.work-card) {
      flex: 0 1 calc((100% - 4.5rem) / 3);
      min-inline-size: 0;
    }

    @media (width <= 960px) {
      .gallery > :global(.work-card) {
        flex-basis: calc((100% - 2.25rem) / 2);
      }
    }

    @media (width <= 600px) {
      .gallery > :global(.work-card) {
        flex-basis: 100%;
      }
    }

    @media (width <= 700px) {
      .head {
        margin-block-end: 2.5rem;
      }
    }
  }
</style>
