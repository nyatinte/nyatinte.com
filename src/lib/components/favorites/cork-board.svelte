<script lang="ts">
  import boardPen from "../../assets/fonts/yusei-magic-subset.woff2?no-inline";
  import type { Favorite } from "../../favorites/favorites";
  import { favoriteImageSrcSet } from "../../favorites/image-variants";
  import { photoTransitionSlug } from "../../favorites/photo-transition.svelte";
  import { favoritePhotoTransitionName } from "../../favorites/view-transition";
  import { getHomeThemeControl } from "../../home-theme-context";

  let { favorites }: { favorites: Array<Favorite> } = $props();
  const control = getHomeThemeControl();
</script>

<svelte:head>
  <link
    as="font"
    crossorigin="anonymous"
    href={boardPen}
    rel="preload"
    type="font/woff2"
  />
</svelte:head>

<div class="board">
  <button
    aria-label="ランプ（ダークテーマ）"
    aria-pressed={control.theme ? control.theme === "dark" : undefined}
    class="lamp"
    onclick={control.toggle}
    type="button"
  >
    <svg aria-hidden="true" height="76" width="100%">
      <rect class="brass" height="30" width="12" x="24%" y="20" />
      <rect class="brass" height="30" width="12" x="74%" y="20" />
      <rect class="bulb" height="8" rx="4" width="94%" x="3%" y="27" />
      <rect class="brass" height="22" rx="11" width="100%" y="8" />
      <rect class="shine" height="3" rx="1.5" width="92%" x="4%" y="12.5" />
      <svg class="pull" x="50%">
        <g class="cord">
          <path d="M0 30v32" />
          <circle cy="66" r="5" />
        </g>
      </svg>
    </svg>
  </button>
  <ul role="list">
    {#each favorites as favorite (favorite.slug)}
      <li>
        <a href={`/favorites/${favorite.slug}`}>
          <img
            alt={favorite.image.alt}
            decoding="async"
            height={favorite.image.height}
            sizes="(width >= 39rem) 14.3rem, calc(50vw - 4.35rem)"
            src={favorite.image.src}
            srcset={favoriteImageSrcSet(favorite.image)}
            style:view-transition-name={photoTransitionSlug() === favorite.slug
              ? favoritePhotoTransitionName(favorite.slug)
              : undefined}
            width={favorite.image.width}
          />
          {favorite.title}
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  /* Vite は 4KB 未満の資産を CSS に埋め込み、先読みと二重になるため、no-inline で止める。 */
  @font-face {
    font-family: "Board Pen";
    src: url("../../assets/fonts/yusei-magic-subset.woff2?no-inline")
      format("woff2");
    font-display: swap;
  }

  .board {
    --frame: round(down, clamp(0.6rem, 2vw, 1.1rem), 1px);

    position: relative;
    isolation: isolate;
    padding: 3.2rem clamp(0.8rem, 3vw, 2rem) 2.2rem;
    margin-block-start: 3.2rem;
    background:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='a'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.14' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .42 0 0 0 0 .25 0 0 0 0 .1 2.6 0 0 0 -1.25'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23a)'/%3E%3C/svg%3E"),
      #cf9f66;
    border: var(--frame) solid;
    border-image: linear-gradient(135deg, #b07a45, #7a4c24) 1;
    box-shadow: 0 1.6rem 2.6rem -1.2rem #0009;
  }

  .board::before,
  .board::after {
    position: absolute;
    inset: calc(-1 * var(--frame));
    z-index: 1;
    content: "";
    pointer-events: none;
  }

  .board::before {
    background: light-dark(#fff, #d2cecb);
    mix-blend-mode: multiply;
    transition: background-color var(--home-theme-duration);
  }

  .board::after {
    background: radial-gradient(
      130% 110% at 50% 0,
      light-dark(#000, #302716),
      light-dark(#000, #2b2314) 55%,
      #000
    );
    mix-blend-mode: color-dodge;
  }

  ul {
    --gap: clamp(1rem, 3vw, 2.2rem);

    display: flex;
    flex-wrap: wrap;
    gap: 2rem var(--gap);
    justify-content: center;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  li {
    inline-size: min(14.3rem, 50% - var(--gap) / 2);
    rotate: var(--tilt);
  }

  li:focus-within {
    z-index: 2;
  }

  li:nth-child(5n + 1) {
    --tilt: -3deg;
    --pin: #c62828;
  }

  li:nth-child(5n + 2) {
    --tilt: 2.5deg;
    --pin: #1565c0;
  }

  li:nth-child(5n + 3) {
    --tilt: -1.5deg;
    --pin: #2e7d32;
  }

  li:nth-child(5n + 4) {
    --tilt: 3.5deg;
    --pin: #f9a825;
  }

  li:nth-child(5n) {
    --tilt: -2.5deg;
    --pin: #ef6c00;
  }

  a {
    position: relative;
    display: block;
    padding: 0.6rem;
    font-family: "Board Pen", "M PLUS 1p", sans-serif;
    font-size: 1.08rem;
    line-height: 1.3;
    color: #2b2118;
    text-align: center;
    text-decoration: none;
    text-wrap: balance;
    line-break: strict;
    background: #fffdf7;
    box-shadow: 0 6px 10px -2px #2e1a0673;
  }

  a::before {
    position: absolute;
    inset-block-start: -0.6rem;
    inset-inline: 0;
    inline-size: 1.25rem;
    block-size: 1.25rem;
    margin-inline: auto;
    content: "";
    background: radial-gradient(circle at 35% 30%, #fff9 14%, var(--pin) 22%);
    border-radius: 50%;
    box-shadow: 2px 5px 4px #0007;
  }

  a:focus-visible {
    outline: 3px solid light-dark(#2b2118, #fffdf7);
    outline-offset: 3px;
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: 1;
    margin-block-end: 0.5rem;
    object-fit: cover;
  }

  .lamp {
    position: absolute;
    inset-block-start: -3.3rem;
    inset-inline: 0;
    z-index: 2;
    inline-size: 55%;
    padding: 0;
    margin-inline: auto;
    cursor: pointer;
    background: none;
    border: 0;
    border-radius: 1rem;
  }

  .lamp:focus-visible {
    outline: 2px solid var(--home-foreground);
    outline-offset: 2px;
  }

  svg {
    display: block;
  }

  .pull {
    overflow: visible;
  }

  .brass {
    fill: #a9813f;
  }

  .shine {
    fill: #e6c98d;
  }

  .bulb {
    fill: light-dark(#efe6d2, #fff0c2);
    filter: drop-shadow(0 2px 6px light-dark(transparent, #ffd070));
  }

  .cord {
    fill: #a9813f;
    stroke: #7d5c28;
    stroke-width: 2;
  }

  @media (prefers-reduced-motion: no-preference) {
    li {
      transition: 200ms ease-out;
      transition-property: rotate, translate;
    }

    li:focus-within,
    li:hover {
      rotate: 0deg;
      translate: 0 -4px;
    }

    .cord {
      transition: translate 200ms cubic-bezier(0.3, 2.2, 0.5, 1);
    }

    .lamp:active .cord {
      translate: 0 7px;
    }

    :global(:root[data-home-theme="dark"][data-theme-transition]) .board::after,
    :global(:root[data-home-theme="dark"][data-theme-transition]) .bulb {
      animation: flicker 0.9s linear;
    }

    :global(:root[data-theme-transition]:has(.board)) {
      --home-theme-duration: 0.4s;
    }
  }

  @keyframes flicker {
    0%,
    35%,
    52% {
      opacity: 0;
    }

    42%,
    64%,
    100% {
      opacity: 1;
    }
  }

  @media (forced-colors: active) {
    .board {
      background: none;
    }

    .board::before,
    .board::after {
      display: none;
    }

    a {
      border: 1px solid;
    }

    .brass,
    .bulb {
      fill: Canvas;
      stroke: ButtonText;
      stroke-width: 2;
    }

    .cord {
      stroke: ButtonText;
    }

    .lamp[aria-pressed="true"] .bulb {
      fill: Highlight;
    }
  }
</style>
