<script lang="ts">
  import "./pogo-sky.css";

  type Pine = {
    readonly h: number;
    readonly w: number;
    readonly x: number;
    readonly y: number;
  };

  function pinePath(h: number, w: number): string {
    const a = w / 2;
    return `M0 ${-h} L${a * 0.34} ${-h * 0.72} L${a * 0.16} ${-h * 0.72} L${a * 0.48} ${-h * 0.52} L${a * 0.22} ${-h * 0.52} L${a * 0.6} ${-h * 0.28} L${a * 0.14} ${-h * 0.28} L${a * 0.14} 0 L${-a * 0.14} 0 L${-a * 0.14} ${-h * 0.28} L${-a * 0.6} ${-h * 0.28} L${-a * 0.22} ${-h * 0.52} L${-a * 0.48} ${-h * 0.52} L${-a * 0.16} ${-h * 0.72} L${-a * 0.34} ${-h * 0.72} Z`;
  }

  const midPines: ReadonlyArray<Pine> = [
    { h: 92, w: 62, x: 70, y: 468 },
    { h: 64, w: 46, x: 190, y: 452 },
    { h: 104, w: 68, x: 330, y: 472 },
    { h: 72, w: 50, x: 470, y: 440 },
    { h: 110, w: 72, x: 610, y: 466 },
    { h: 68, w: 46, x: 760, y: 448 },
    { h: 96, w: 64, x: 900, y: 470 },
    { h: 120, w: 76, x: 1060, y: 458 },
    { h: 78, w: 52, x: 1210, y: 438 },
    { h: 100, w: 66, x: 1360, y: 470 },
  ];

  const frontPines: ReadonlyArray<Pine> = [
    { h: 168, w: 106, x: 60, y: 520 },
    { h: 118, w: 78, x: 210, y: 520 },
    { h: 146, w: 94, x: 390, y: 520 },
    { h: 108, w: 72, x: 760, y: 520 },
    { h: 156, w: 100, x: 1090, y: 520 },
    { h: 124, w: 82, x: 1280, y: 520 },
    { h: 182, w: 114, x: 1420, y: 520 },
  ];
</script>

<div aria-hidden="true" class="pogo-sky">
  <div class="pogo-sky-cloud pogo-sky-cloud-one">
    <svg viewBox="0 0 120 36">
      <ellipse cx="28" cy="26" rx="24" ry="9" />
      <ellipse cx="52" cy="18" rx="22" ry="12" />
      <ellipse cx="78" cy="22" rx="24" ry="11" />
      <ellipse cx="96" cy="28" rx="20" ry="8" />
    </svg>
  </div>
  <div class="pogo-sky-cloud pogo-sky-cloud-two">
    <svg viewBox="0 0 120 36">
      <ellipse cx="26" cy="27" rx="20" ry="8" />
      <ellipse cx="48" cy="20" rx="24" ry="12" />
      <ellipse cx="74" cy="24" rx="26" ry="11" />
      <ellipse cx="96" cy="29" rx="18" ry="7" />
    </svg>
  </div>
  <div class="pogo-sky-cloud pogo-sky-cloud-three">
    <svg viewBox="0 0 120 36">
      <ellipse cx="30" cy="25" rx="26" ry="10" />
      <ellipse cx="60" cy="16" rx="20" ry="11" />
      <ellipse cx="84" cy="25" rx="22" ry="9" />
    </svg>
  </div>
  <svg
    class="pogo-sky-hills"
    preserveAspectRatio="xMidYMax slice"
    viewBox="0 0 1440 520"
  >
    <path
      class="pogo-sky-mountain-far"
      d="M0 380 L170 180 L260 250 L420 70 L560 250 L700 140 L840 290 L980 120 L1120 260 L1260 170 L1440 350 V520 H0 Z"
    />
    <path
      class="pogo-sky-mountain-cap"
      d="M420 70 L374 152 L404 140 L420 160 L444 138 L468 146 Z M980 120 L936 196 L964 184 L982 206 L1006 182 L1030 184 Z M700 140 L662 202 L688 192 L704 210 L726 190 L746 196 Z"
    />
    <path
      class="pogo-sky-mountain-mid"
      d="M0 440 L120 320 L230 382 L360 250 L470 342 L600 190 L720 334 L860 260 L980 356 L1120 282 L1250 372 L1360 312 L1440 392 V520 H0 Z"
    />
    <g class="pogo-sky-pines-mid">
      {#each midPines as pine, index (index)}
        <path
          d={pinePath(pine.h, pine.w)}
          transform="translate({pine.x} {pine.y})"
        />
      {/each}
    </g>
    <path
      class="pogo-sky-mountain-front"
      d="M0 486 L160 424 L300 474 L460 412 L620 486 L780 432 L940 494 L1100 442 L1260 486 L1440 452 V520 H0 Z"
    />
    <g class="pogo-sky-pines-front">
      {#each frontPines as pine, index (index)}
        <path
          d={pinePath(pine.h, pine.w)}
          transform="translate({pine.x} {pine.y})"
        />
      {/each}
    </g>
  </svg>
</div>
