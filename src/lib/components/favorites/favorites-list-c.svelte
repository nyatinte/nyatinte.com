<script lang="ts">
  import gamepad from "@tabler/icons/outline/device-gamepad-2.svg?url";
  import { packBubbles } from "../../favorites/pack-bubbles";
  import type { Favorite } from "../../favorites/favorites";
  import { favoriteHref, type FavoriteVariant } from "../../favorites/variant";

  let {
    favorites,
    variant,
  }: { favorites: Array<Favorite>; variant: FavoriteVariant } = $props();

  const layout = $derived(packBubbles(favorites.length));
</script>

<div class="scene" style:aspect-ratio={`100 / ${layout.height}`}>
  {#each favorites as favorite, index (favorite.slug)}
    {@const bubble = layout.bubbles[index]}
    <a
      class="bubble"
      href={favoriteHref(`/favorites/${favorite.slug}`, variant)}
      style:left={`${bubble.x}%`}
      style:top={`${(bubble.y / layout.height) * 100}%`}
      style:width={`${bubble.size}%`}
      style:--bubble-delay={`${-(index % 5) * 0.8}s`}
      style:--bubble-duration={`${6 + (index % 4)}s`}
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
      <span class="title">
        <span class="title-text">{favorite.title}</span>
      </span>
    </a>
  {/each}
</div>

<style>
  .scene {
    position: relative;
    inline-size: 100%;
  }

  .bubble {
    position: absolute;
    overflow: hidden;
    aspect-ratio: 1;
    color: inherit;
    text-decoration: none;
    border: 1px solid var(--home-nav-border);
    border-radius: 50%;
    box-shadow: 0 0.8rem 1.6rem
      color-mix(in srgb, var(--home-far-ice) 35%, transparent);
    animation: bubble-drift var(--bubble-duration, 7s) ease-in-out infinite
      alternate;
    animation-delay: var(--bubble-delay, 0s);
    will-change: transform;
  }

  .media {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background:
      radial-gradient(
        circle at 30% 25%,
        rgb(255 255 255 / 45%),
        transparent 62%
      ),
      linear-gradient(180deg, var(--home-far-ice), var(--home-glacier));
    transition: transform 180ms ease;
  }

  .media img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .placeholder {
    inline-size: 24%;
    block-size: 24%;
    background-color: var(--home-foreground);
    opacity: 0.6;
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  .title {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    padding: 28% 20% 20%;
    color: var(--home-foreground);
    text-align: center;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--home-background) 88%, transparent),
      transparent
    );
  }

  .title-text {
    display: block;
    max-block-size: 3.75em;
    overflow: hidden;
    font-size: clamp(0.58rem, 1.4vw + 0.22rem, 0.8rem);
    font-weight: 600;
    line-height: 1.25;
    text-wrap: balance;
  }

  .bubble:hover .media {
    transform: scale(1.04);
  }

  .bubble:hover,
  .bubble:active,
  .bubble:focus-visible {
    animation-play-state: paused;
  }

  .bubble:focus-visible {
    outline: 2px solid var(--home-accent);
    outline-offset: 3px;
  }

  @keyframes bubble-drift {
    from {
      transform: translate3d(
          calc(-2px * var(--bubble-drift-factor, 1)),
          calc(2px * var(--bubble-drift-factor, 1)),
          0
        )
        scale(1);
    }

    to {
      transform: translate3d(
          calc(2px * var(--bubble-drift-factor, 1)),
          calc(-3px * var(--bubble-drift-factor, 1)),
          0
        )
        scale(1.012);
    }
  }

  @media (hover: none) {
    .bubble {
      --bubble-drift-factor: 0.5;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bubble {
      animation: none;
    }

    .media {
      transition: none;
    }

    .bubble:hover .media {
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
