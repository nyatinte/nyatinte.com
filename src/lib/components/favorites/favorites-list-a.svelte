<script lang="ts">
  import gamepad from "@tabler/icons/outline/device-gamepad-2.svg?url";
  import type { Favorite } from "../../favorites/favorites";
  import { favoriteHref, type FavoriteVariant } from "../../favorites/variant";

  let {
    favorites,
    variant,
  }: { favorites: Array<Favorite>; variant: FavoriteVariant } = $props();
</script>

<ul class="gallery" role="list">
  {#each favorites as favorite (favorite.slug)}
    <li>
      <a
        class="card"
        href={favoriteHref(`/favorites/${favorite.slug}`, variant)}
      >
        <span class="image">
          {#if favorite.image}
            <img
              alt={favorite.image.alt}
              height={favorite.image.height}
              src={favorite.image.src}
              width={favorite.image.width}
            />
          {:else}
            <span
              aria-hidden="true"
              class="placeholder"
              style:mask-image={`url("${gamepad}")`}
            ></span>
          {/if}
        </span>
        <span class="title">{favorite.title}</span>
      </a>
    </li>
  {/each}
</ul>

<style>
  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
    gap: 1.25rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .card {
    display: grid;
    overflow: hidden;
    color: inherit;
    text-decoration: none;
    background: var(--home-nav-background);
    border: 1px solid var(--home-nav-border);
    border-radius: 0.75rem;
    transition:
      transform 180ms ease,
      border-color 180ms ease;
  }

  .card:hover {
    border-color: var(--home-accent);
    transform: translateY(-2px);
  }

  .card:focus-visible {
    outline: 2px solid var(--home-accent);
    outline-offset: 2px;
  }

  .image {
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 9;
    overflow: hidden;
  }

  .image img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .placeholder {
    inline-size: 2.5rem;
    block-size: 2.5rem;
    background-color: var(--home-foreground);
    opacity: 0.55;
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  .title {
    padding: 0.75rem 1rem;
    font-weight: 600;
    line-height: 1.4;
    border-block-start: 1px solid var(--home-nav-border);
  }

  @media (prefers-reduced-motion: reduce) {
    .card {
      transition: none;
    }

    .card:hover {
      transform: none;
    }
  }

  @media (forced-colors: active) {
    .placeholder {
      forced-color-adjust: none;
      background-color: CanvasText;
    }
  }
</style>
