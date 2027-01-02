<script lang="ts">
  import type { Favorite } from "../../favorites/favorites";
  import { favoriteImageSrcSet } from "../../favorites/image-variants";
  import { photoTransitionSlug } from "../../favorites/photo-transition.svelte";
  import { favoritePhotoTransitionName } from "../../favorites/view-transition";
  import { getHomeThemeControl } from "../../home-theme-context";

  let { favorites }: { favorites: Array<Favorite> } = $props();
  const control = getHomeThemeControl();
</script>

<div class="board">
  <button
    aria-label="ランプ"
    aria-pressed={control.theme === null ? undefined : control.theme === "dark"}
    class="lamp"
    onclick={control.toggle}
    type="button"
  >
    <span aria-hidden="true" class="shade"></span>
    <span aria-hidden="true" class="bulb"></span>
  </button>
  <ul class="grid" role="list">
    {#each favorites as favorite (favorite.slug)}
      {@const wide = favorite.image.width > favorite.image.height}
      <li class="polaroid" style:--span={wide ? 2 : 1}>
        <a class="link" href={`/favorites/${favorite.slug}`}>
          <img
            alt={favorite.image.alt}
            class="photo"
            decoding="async"
            height={favorite.image.height}
            sizes={wide
              ? "(min-width: 48rem) 50vw, 92vw"
              : "(min-width: 48rem) 25vw, 45vw"}
            src={favorite.image.src}
            srcset={favoriteImageSrcSet(favorite.image)}
            style:--ar={`${favorite.image.width} / ${favorite.image.height}`}
            style:view-transition-name={photoTransitionSlug() === favorite.slug
              ? favoritePhotoTransitionName(favorite.slug)
              : undefined}
            width={favorite.image.width}
          />
          <span class="name">{favorite.title}</span>
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  .board {
    --cork: light-dark(#c8965c, #7f5831);
    --dot: light-dark(#8f5f30, #4a2f16);
    --glow: light-dark(transparent, #ffcf7a73);
    --frame-a: light-dark(#b07a45, #6e4826);
    --frame-b: light-dark(#7a4c24, #3f2611);
    position: relative;
    padding: clamp(1.5rem, 4vw, 2.2rem) clamp(0.9rem, 3.5vw, 2rem);
    background:
      radial-gradient(var(--dot) 1.5px, transparent 2px) 0 0 / 17px 19px,
      radial-gradient(light-dark(#e3b67e, #a07744) 2px, transparent 3px) 0 0 /
        23px 21px,
      var(--cork);
    border: clamp(0.6rem, 2vw, 1.1rem) solid transparent;
    border-image: linear-gradient(135deg, var(--frame-a), var(--frame-b)) 1;
    box-shadow: 0 1.6rem 2.6rem -1.2rem light-dark(#16324a99, #000);
  }

  .board::before {
    position: absolute;
    inset: 0;
    content: "";
    pointer-events: none;
    background: radial-gradient(70% 60% at 50% 0, var(--glow), transparent);
  }

  .grid {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-flow: dense;
    gap: clamp(1.1rem, 3vw, 1.6rem) clamp(0.8rem, 2vw, 1.3rem);
    align-items: start;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .polaroid {
    grid-column: span var(--span, 1);
    rotate: var(--tilt, 0deg);
  }

  .link {
    position: relative;
    display: block;
    padding: 0.5rem 0.5rem 0.35rem;
    text-decoration: none;
    background: light-dark(#fffdf7, #ded6c5);
    box-shadow: 0 6px 10px -2px light-dark(#2e1a0673, #0000008c);
  }

  .link::before {
    position: absolute;
    inset-block-start: -0.6rem;
    inset-inline-start: 50%;
    inline-size: 1.25rem;
    aspect-ratio: 1;
    content: "";
    background: var(--pin, #c62828);
    border-radius: 50%;
    box-shadow: 2px 5px 4px rgb(0 0 0 / 45%);
    translate: -50% 0;
  }

  .photo {
    display: block;
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: var(--ar, 1);
    object-fit: cover;
  }

  .name {
    display: block;
    padding-block-start: 0.4rem;
    font-size: 0.95rem;
    color: #2b2118;
    text-align: center;
  }

  .link:focus-visible {
    outline: 3px solid light-dark(#2b2118, #fffdf7);
    outline-offset: 3px;
  }

  .polaroid:nth-child(5n + 1) {
    --tilt: -3deg;
    --pin: #c62828;
  }
  .polaroid:nth-child(5n + 2) {
    --tilt: 2.5deg;
    --pin: #1565c0;
  }
  .polaroid:nth-child(5n + 3) {
    --tilt: -1.5deg;
    --pin: #2e7d32;
  }
  .polaroid:nth-child(5n + 4) {
    --tilt: 3.5deg;
    --pin: #f9a825;
  }
  .polaroid:nth-child(5n + 5) {
    --tilt: -2.5deg;
    --pin: #ef6c00;
  }

  .lamp {
    position: absolute;
    inset-block-start: -1.35rem;
    inset-inline-start: 50%;
    z-index: 2;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    padding: 0;
    background: transparent;
    border: 0;
    translate: -50% 0;
  }
  .lamp:active {
    scale: 0.94;
  }
  .shade {
    position: absolute;
    inset-block-start: 0.4rem;
    inset-inline-start: 0.575rem;
    inline-size: 1.6rem;
    block-size: 0.9rem;
    background: light-dark(#8a5a2f, #b07a45);
    clip-path: polygon(20% 0, 80% 0, 100% 100%, 0 100%);
  }
  .bulb {
    position: absolute;
    inset-block-start: 1.3rem;
    inset-inline-start: 1.1rem;
    inline-size: 0.55rem;
    block-size: 0.55rem;
    background: light-dark(#d9c9a3, #ffd07a);
    border-radius: 50%;
    box-shadow: 0 0 0.6rem 0.15rem var(--glow);
  }
  .lamp:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 4px;
  }

  @media (width >= 48rem) {
    .grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  @media (prefers-reduced-motion: no-preference) and (hover: hover) {
    .polaroid {
      transition: 160ms ease;
    }
    .polaroid:hover,
    .polaroid:focus-within {
      rotate: 0deg;
      translate: 0 -3px;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    :global(:root[data-theme-transition]) .board::before,
    :global(:root[data-theme-transition]) .bulb {
      animation: lamp-flicker 0.9s var(--home-theme-easing);
    }
  }

  @keyframes lamp-flicker {
    0% {
      opacity: 0.25;
    }
    22% {
      opacity: 1;
    }
    44% {
      opacity: 0.45;
    }
    100% {
      opacity: 1;
    }
  }

  @media (forced-colors: active) {
    .lamp {
      border: 1px solid CanvasText;
    }

    .name {
      color: CanvasText;
    }
  }
</style>
