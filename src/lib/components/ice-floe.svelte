<script lang="ts">
  const largeShape = "1,4 60,0 99,3 100,90 84,100 2,97 0,60";
  const shapes = [
    "2,0 97,3 100,55 98,97 12,100 0,93",
    "0,5 62,0 99,2 100,92 88,100 2,97",
    "1,3 92,0 100,8 98,98 40,100 0,96",
  ];

  let { index, large }: { index: number; large: boolean } = $props();
  const points = $derived(large ? largeShape : shapes[index % shapes.length]);
</script>

<div aria-hidden="true" class="floe">
  <svg class="side" preserveAspectRatio="none" viewBox="0 0 100 100">
    <polygon {points} />
  </svg>
  <svg preserveAspectRatio="none" viewBox="0 0 100 100">
    <polygon {points} />
  </svg>
</div>

<style>
  .floe {
    --floe-color: light-dark(oklch(97.5% 0.01 205deg), var(--home-glacier));

    position: absolute;
    inset: 0;
    z-index: -1;
  }

  svg {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    overflow: visible;
  }

  .side {
    --floe-color: light-dark(oklch(70% 0.06 221deg), oklch(60% 0.055 228deg));

    inset-inline: 3px;
    inline-size: calc(100% - 6px);
    translate: 0 0.5rem;
  }

  polygon {
    fill: var(--floe-color);
    stroke: var(--floe-color);
    stroke-width: 8px;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
    transition:
      fill var(--home-theme-duration) var(--home-theme-easing),
      stroke var(--home-theme-duration) var(--home-theme-easing);
  }

  @media (forced-colors: active) {
    .floe {
      display: none;
    }
  }
</style>
