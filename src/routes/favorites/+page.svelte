<script lang="ts">
  import FavoritesBubbles from "../../lib/components/favorites/favorites-bubbles.svelte";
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

<main class="favorites">
  <h1>好きなもの</h1>
  <p class="lead">{data.description}</p>
  <FavoritesBubbles favorites={data.favorites} />
</main>

<style>
  .favorites {
    width: min(52rem, calc(100% - 2.5rem));
    padding-block: 1rem 4rem;
    margin-inline: auto;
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
