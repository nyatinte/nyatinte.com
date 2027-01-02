<script lang="ts">
  const shapes = {
    large: {
      light:
        "2,5 19,0 46,3 71,0 97,4 98.5,24 90,10 70,7 47,10 20,6 5,13 1.1,28",
      outline:
        "2,5 19,0 46,3 71,0 97,4 100,38 98,88 82,100 48,97 17,100 1,92 0,44",
      shade: "98,88 82,100 48,97 17,100 1,92 1.1,84 18,94 49,92 81,94 98.1,79",
    },
    a: {
      light: "3,0 36,4 70,0 98,7 98.6,30 91,12 69,7 37,11 9,7 1.3,26",
      outline: "3,0 36,4 70,0 98,7 100,62 96,97 64,100 30,95 4,100 0,40",
      shade: "96,97 64,100 30,95 4,100 3.6,90 30,91 63,95 96.7,88",
    },
    b: {
      light: "0,12 12,0 47,3 82,0 99,9 99.1,32 90,14 80,7 48,10 15,8 0.7,30",
      outline: "0,12 12,0 47,3 82,0 99,9 100,74 93,100 58,97 20,100 2,92",
      shade:
        "97.3,84 93,100 58,97 20,100 2,92 2.1,86 21,95 57,93 91.5,95 98,80",
    },
    c: {
      light: "1,6 24,0 58,4 95,0 100,14 99.3,34 92,8 57,11 25,7 5,14 1,30",
      outline: "1,6 24,0 58,4 95,0 100,14 98.5,88 92,100 52,96 10,100 0,92",
      shade:
        "98.5,88 92,100 52,96 10,100 0,92 0.4,86 11,94 51,92 90.5,94 98.3,82",
    },
  };

  let { index, large }: { index: number; large: boolean } = $props();
  const shape = $derived(
    large ? shapes.large : [shapes.a, shapes.b, shapes.c][index % 3],
  );
</script>

<div aria-hidden="true" class="floe">
  <svg class="side" preserveAspectRatio="none" viewBox="0 0 100 100">
    <polygon points={shape.outline} />
  </svg>
  <svg class="top" preserveAspectRatio="none" viewBox="0 0 100 100">
    <polygon class="face" points={shape.outline} />
    <polygon class="light" points={shape.light} />
    <polygon class="shade" points={shape.shade} />
  </svg>
</div>

<style>
  .floe {
    --floe-face: light-dark(oklch(97.5% 0.01 205deg), var(--home-glacier));
    --floe-light: light-dark(
      oklch(99.5% 0.003 205deg),
      var(--home-glacier-highlight)
    );
    --floe-shade: light-dark(
      oklch(94% 0.018 210deg),
      var(--home-glacier-depth)
    );
    --floe-side: light-dark(oklch(68% 0.065 222deg), oklch(60% 0.055 228deg));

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
    inset-inline: 4px;
    inline-size: calc(100% - 8px);
    translate: 0 0.7rem;
  }

  polygon {
    stroke-width: 4px;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
    transition:
      fill var(--home-theme-duration) var(--home-theme-easing),
      stroke var(--home-theme-duration) var(--home-theme-easing);
  }

  .side polygon {
    fill: var(--floe-side);
    stroke: var(--floe-side);
  }

  .face {
    fill: var(--floe-face);
    stroke: var(--floe-face);
  }

  .light {
    fill: var(--floe-light);
    stroke: var(--floe-light);
  }

  .shade {
    fill: var(--floe-shade);
    stroke: var(--floe-shade);
  }

  @media (forced-colors: active) {
    .floe {
      display: none;
    }
  }
</style>
