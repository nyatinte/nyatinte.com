<script lang="ts">
  import "./pogo-flora.css";

  type Leaf = {
    readonly angle: number;
    readonly cx: number;
    readonly cy: number;
    readonly rx: number;
    readonly ry: number;
  };

  type Tree = {
    readonly baseX: number;
    readonly baseY: number;
    readonly leaves: ReadonlyArray<Leaf>;
    readonly trunk: string;
    readonly trunkOpacity: number;
  };

  function fan(
    baseX: number,
    baseY: number,
    length: number,
    width: number,
    angles: ReadonlyArray<number>,
  ): Array<Leaf> {
    return angles.map((angle) => {
      const rad = (angle * Math.PI) / 180;
      return {
        angle,
        cx: baseX + Math.sin(rad) * length * 0.5,
        cy: baseY - Math.cos(rad) * length * 0.5,
        rx: width / 2,
        ry: length / 2,
      };
    });
  }

  function taper(
    baseX: number,
    baseY: number,
    topY: number,
    baseWidth: number,
    topWidth: number,
  ): string {
    const left = baseX - baseWidth / 2;
    const right = baseX + baseWidth / 2;
    const topLeft = baseX - topWidth / 2;
    const topRight = baseX + topWidth / 2;
    return `M${left} ${baseY} C${left} ${baseY - 120} ${topLeft - 10} ${topY + 180} ${topLeft} ${topY} L${topRight} ${topY} C${topRight + 10} ${topY + 180} ${right} ${baseY - 120} ${right} ${baseY} Z`;
  }

  const backTrees: ReadonlyArray<Tree> = [
    {
      baseX: 520,
      baseY: 900,
      leaves: fan(520, 560, 360, 78, [-54, -36, -18, 0, 18, 36, 54]),
      trunk: taper(520, 900, 520, 70, 34),
      trunkOpacity: 0.55,
    },
    {
      baseX: 1080,
      baseY: 900,
      leaves: fan(1080, 580, 400, 82, [-54, -36, -18, 0, 18, 36, 54]),
      trunk: taper(1080, 900, 540, 74, 36),
      trunkOpacity: 0.55,
    },
  ];

  const mainTrees: ReadonlyArray<Tree> = [
    {
      baseX: 220,
      baseY: 880,
      leaves: fan(220, 790, 590, 130, [-60, -40, -20, 0, 20, 40, 60]),
      trunk: taper(220, 900, 680, 118, 56),
      trunkOpacity: 0.85,
    },
    {
      baseX: 1460,
      baseY: 860,
      leaves: fan(1460, 780, 600, 132, [-58, -38, -19, 0, 19, 38, 58]),
      trunk: taper(1460, 900, 670, 120, 58),
      trunkOpacity: 0.85,
    },
  ];
</script>

<svg
  aria-hidden="true"
  class="pogo-flora"
  preserveAspectRatio="xMidYMid slice"
  viewBox="0 0 1600 900"
>
  <path
    class="pogo-flora-trunk-center"
    d="M690 920 C676 690 692 360 716 40 C724 -30 876 -30 884 40 C908 360 924 690 910 920 Z"
  />
  <path
    class="pogo-flora-trunk-rib"
    d="M754 920 C748 660 756 330 770 0 M846 920 C852 660 844 330 830 0"
  />
  {#each backTrees as tree (tree.baseX)}
    <g class="pogo-flora-back">
      <path
        class="pogo-flora-trunk"
        d={tree.trunk}
        opacity={tree.trunkOpacity}
      />
      {#each tree.leaves as leaf, index (index)}
        <ellipse
          class="pogo-flora-leaf"
          cx={leaf.cx}
          cy={leaf.cy}
          rx={leaf.rx}
          ry={leaf.ry}
          transform="rotate({leaf.angle} {leaf.cx} {leaf.cy})"
        />
      {/each}
    </g>
  {/each}
  {#each mainTrees as tree (tree.baseX)}
    <g class="pogo-flora-main">
      <path
        class="pogo-flora-trunk"
        d={tree.trunk}
        opacity={tree.trunkOpacity}
      />
      {#each tree.leaves as leaf, index (index)}
        <ellipse
          class:alt={index % 2 === 1}
          class="pogo-flora-leaf"
          cx={leaf.cx}
          cy={leaf.cy}
          rx={leaf.rx}
          ry={leaf.ry}
          transform="rotate({leaf.angle} {leaf.cx} {leaf.cy})"
        />
      {/each}
    </g>
  {/each}
</svg>
