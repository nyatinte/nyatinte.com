<script lang="ts">
  import FavoriteImage from "../../lib/components/favorite-image.svelte";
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
  <ul class="gallery" role="list">
    {#each data.favorites as favorite (favorite.slug)}
      <li>
        <a class="card" href={`/favorites/${favorite.slug}`}>
          <FavoriteImage image={favorite.image} />
          <span class="title">{favorite.title}</span>
        </a>
      </li>
    {/each}
  </ul>
</main>

<style>
  .favorites {
    width: min(64rem, calc(100% - 2.5rem));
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

  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
    gap: 1.5rem 1.25rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .card {
    display: grid;
    gap: 0.6rem;
    color: inherit;
    text-decoration: none;
    border-radius: 0.75rem;
  }

  .title {
    padding-inline: 0.1rem;
    font-weight: 600;
    line-height: 1.4;
  }

  .card:hover .title {
    text-decoration: underline;
  }

  .card:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 4px;
  }
</style>
