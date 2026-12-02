<script lang="ts">
  import FavoritesListA from "../../lib/components/favorites/favorites-list-a.svelte";
  import FavoritesListB from "../../lib/components/favorites/favorites-list-b.svelte";
  import FavoritesListC from "../../lib/components/favorites/favorites-list-c.svelte";
  import PageMeta from "../../lib/components/page-meta.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const title = "好きなもの | nyatinte.com";
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.description}
  image={data.image}
  {title}
/>

<main class="favorites favorites-{data.variant}">
  <h1>好きなもの</h1>
  <p class="lead">{data.description}</p>
  {#if data.variant === "b"}
    <FavoritesListB favorites={data.favorites} variant={data.variant} />
  {:else if data.variant === "c"}
    <FavoritesListC favorites={data.favorites} variant={data.variant} />
  {:else}
    <FavoritesListA favorites={data.favorites} variant={data.variant} />
  {/if}
</main>

<style>
  .favorites {
    padding-block: 1rem 4rem;
    margin-inline: auto;
  }

  .favorites-a,
  .favorites-b {
    width: min(64rem, calc(100% - 2.5rem));
  }

  .favorites-c {
    width: min(44rem, calc(100% - 2.5rem));
  }

  h1 {
    margin: 0;
    font-size: clamp(2.5rem, 2rem + 2vw, 4rem);
    font-weight: 400;
    line-height: 1.1;
    letter-spacing: -0.05em;
  }

  .lead {
    margin: 0.8rem 0 2rem;
    font-size: 1.05rem;
  }
</style>
