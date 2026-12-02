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
        <span class="media">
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
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr));
    gap: 0.75rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .card {
    position: relative;
    display: block;
    overflow: hidden;
    aspect-ratio: 4 / 3;
    color: inherit;
    text-decoration: none;
    border-radius: 0.5rem;
  }

  .media {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: linear-gradient(
      to bottom,
      var(--home-far-ice),
      var(--home-glacier)
    );
    transition: transform 180ms ease;
  }

  .media img {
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
    transform: translateY(-8%);
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  .title {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    padding: 1.8rem 0.65rem 0.55rem;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.35;
    color: var(--home-foreground);
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--home-background) 88%, transparent),
      transparent
    );
    transition: color 180ms ease;
  }

  .card:hover .media {
    transform: scale(1.04);
  }

  .card:hover .title {
    color: var(--home-accent);
  }

  .card:focus-visible {
    outline: 2px solid var(--home-accent);
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    .media,
    .title {
      transition: none;
    }

    .card:hover .media {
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
