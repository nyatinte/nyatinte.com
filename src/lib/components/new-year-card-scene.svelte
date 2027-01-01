<script lang="ts">
  const FLOCK = [
    { x: 23, y: 297 },
    { x: 46, y: 294 },
  ];
</script>

{#snippet wool(cx: number, cy: number, scale: number)}
  <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
    <path
      class="wool"
      d="M-34 14 a13 13 0 0 1 -4 -22 a14 14 0 0 1 18 -16 a16 16 0 0 1 28 -2 a14 14 0 0 1 22 14 a13 13 0 0 1 2 24 a12 12 0 0 1 -18 5 a14 14 0 0 1 -24 1 a13 13 0 0 1 -24 -4Z"
    />
    <path
      class="wool-line"
      d="M-20 -6 a7 7 0 0 1 12 -3 M0 -12 a7 7 0 0 1 13 1 M-8 7 a7 7 0 0 1 13 0 M15 4 a6 6 0 0 1 10 -3"
    />
  </g>
{/snippet}

{#snippet horn(cx: number, cy: number, scale: number)}
  <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
    <path
      class="horn"
      d="M-8 -13 C10 -20 24 -7 20 8 C17 21 -1 24 -7 13 C-11 4 0 -3 6 4"
    />
    <path
      class="horn-line"
      d="M4 -20 L2 -11 M17 -14 L11 -7 M24 1 L15 2 M18 15 L12 9"
    />
  </g>
{/snippet}

<svg class="layer inside" style:--z="-18" viewBox="0 0 330 488">
  <rect class="sky" height="488" width="330" />
  <path
    class="aurora"
    d="M0 70 C70 20 120 120 200 66 S300 40 330 74 V130 C270 92 230 130 170 142 S60 96 0 142Z"
  />
</svg>
<svg class="layer inside" style:--z="-16" viewBox="0 0 330 488">
  <circle class="sun" cx="110" cy="164" r="46" />
</svg>
<svg class="layer inside" style:--z="-14" viewBox="0 0 330 488">
  <path
    class="fuji"
    d="M-60 312 C10 284 62 236 90 170 Q100 174 110 171 T130 170 C158 236 214 284 290 312Z"
  />
  <path
    class="fuji-snow"
    d="M90 170 Q100 174 110 171 T130 170 C138 189 148 206 160 222 L146 216 136 230 124 214 112 234 101 215 88 229 78 216 61 222 C73 206 82 189 90 170Z"
  />
  <image
    height="44"
    href="/images/pogo-sticker.webp"
    width="26"
    x="94"
    y="133"
  />
</svg>
<svg class="layer inside" style:--z="-10" viewBox="0 0 330 488">
  <path class="sea" d="M0 292 Q90 280 180 290 T330 286 V488 H0Z" />
  <path
    class="distant-ice"
    d="M0 306 L46 297 92 306 78 318 0 324Z M226 302 L274 292 330 298 V322 L262 318Z"
  />
  {#each FLOCK as { x, y } (x)}
    <g transform={`translate(${x} ${y})`}>
      <path class="horn-line" d="M-4 4 V10 M4 4 V10" />
      <ellipse class="wool" rx="9" ry="6" />
      <circle class="sheep-face" cx="9" cy="-2" r="3.5" />
    </g>
  {/each}
</svg>
<svg class="layer inside" style:--z="-4" viewBox="0 0 330 488">
  <path
    class="glacier"
    d="M0 372 L52 352 118 360 190 346 252 358 330 342 V488 H0Z"
  />
  <path
    class="ice-depth"
    d="M52 352 L118 360 98 396 40 388Z M190 346 L252 358 238 400 176 384Z"
  />
  <path
    class="ice-facet"
    d="M118 360 L190 346 176 384 98 396Z M252 358 L330 342 V392 L238 400Z"
  />
  <ellipse class="ground-shadow" cx="88" cy="422" rx="50" ry="7" />
  <ellipse class="ground-shadow" cx="222" cy="418" rx="78" ry="9" />
</svg>
<svg class="layer raised" style:--z="10" viewBox="0 0 330 488">
  <image
    height="215"
    href="/images/adult-penguin.webp"
    width="176"
    x="128"
    y="204"
  />
  {@render wool(216, 201, 1.02)}
  {@render horn(232, 228, 0.95)}
</svg>
<svg class="layer raised" style:--z="20" viewBox="0 0 330 488">
  <image
    height="138"
    href="/images/chick-penguin.webp"
    width="97"
    x="38"
    y="286"
  />
  <g transform="translate(92 287) rotate(-21)">
    {@render wool(3, 0, 0.56)}
    {@render horn(-15, 17, 0.4)}
  </g>
</svg>
<svg class="layer raised" style:--z="32" viewBox="0 0 330 488">
  <g transform="translate(270 398)">
    <path class="sheep-leg" d="M-18 20 V36 M-6 22 V38 M12 22 V38 M22 18 V35" />
    {@render wool(4, 6, 1.05)}
    {#each [-1, 1] as side (side)}
      <g transform={`translate(-26 -11) scale(${side} 1) rotate(22)`}>
        <ellipse class="sheep-face" cx="17" rx="9" ry="4.6" />
        <ellipse class="sheep-ear" cx="18" cy="0.6" rx="5.6" ry="2.3" />
      </g>
    {/each}
    <path
      class="sheep-face"
      d="M-38 -12 C-38 -26 -14 -26 -14 -12 C-14 4 -20 11 -26 11 S-38 4 -38 -12Z"
    />
    {@render wool(-25, -21, 0.38)}
    <circle class="sheep-eye" cx="-31" cy="-6" r="1.8" />
    <circle class="sheep-eye" cx="-21" cy="-6" r="1.8" />
  </g>
</svg>
<svg class="layer raised" style:--z="14" viewBox="0 0 330 488">
  <text class="greeting" x="165" y="64">HAPPY</text>
  <text class="greeting" x="165" y="107">NEW YEAR</text>
  <text class="year" x="165" y="467">2027</text>
</svg>

<style>
  @font-face {
    font-family: "New Year Card";
    src: url("../assets/fonts/fraunces-new-year.woff2") format("woff2");
    font-display: swap;
  }
  .layer {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
    pointer-events: none;
    transform: translateZ(calc(var(--z) * var(--u)));
  }
  .inside {
    clip-path: inset(calc(4 * var(--u)));
  }
  .raised {
    filter: drop-shadow(
      calc(1 * var(--u)) calc(2 * var(--u)) calc(1.5 * var(--u))
        oklch(30% 0.05 240deg / 24%)
    );
  }
  .sky {
    fill: var(--home-sky);
  }
  .aurora {
    fill: var(--home-aurora-mint);
    opacity: 0.35;
  }
  .sun {
    fill: var(--home-sun);
  }
  .fuji {
    fill: oklch(58% 0.075 245deg);
  }
  .fuji-snow {
    fill: oklch(99% 0.005 220deg);
  }
  .sea {
    fill: var(--home-sea);
  }
  .distant-ice {
    fill: var(--home-distant-ice);
  }
  .glacier {
    fill: var(--home-glacier);
  }
  .ice-depth {
    fill: var(--home-glacier-depth);
  }
  .ice-facet {
    fill: var(--home-glacier-highlight);
  }
  .ground-shadow {
    fill: oklch(45% 0.05 233deg / 22%);
  }
  .wool {
    fill: oklch(97% 0.02 85deg);
    stroke: oklch(82% 0.035 75deg);
    stroke-width: 1.5;
  }
  .wool-line,
  .horn-line {
    fill: none;
    stroke: oklch(76% 0.045 75deg);
    stroke-linecap: round;
    stroke-width: 2;
  }
  .horn {
    fill: none;
    stroke: oklch(70% 0.09 70deg);
    stroke-linecap: round;
    stroke-width: 9;
  }
  .horn-line {
    stroke: oklch(56% 0.08 65deg);
  }
  .sheep-face {
    fill: oklch(42% 0.035 55deg);
  }
  .sheep-ear {
    fill: oklch(76% 0.08 35deg);
  }
  .sheep-leg {
    fill: none;
    stroke: oklch(42% 0.035 55deg);
    stroke-linecap: round;
    stroke-width: 6;
  }
  .sheep-eye {
    fill: oklch(98% 0 0deg);
  }
  text {
    font-family: "New Year Card", serif;
    fill: var(--home-foreground);
    text-anchor: middle;
  }
  .greeting {
    font-size: 51px;
  }
  .year {
    font-size: 41px;
    letter-spacing: 0.04em;
  }
</style>
