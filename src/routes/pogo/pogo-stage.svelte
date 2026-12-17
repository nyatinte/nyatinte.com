<script lang="ts">
  import type { Point2D } from "../../lib/pogo/coords";
  import {
    GOAL_SURFACE_Y,
    GOAL_ZONE,
    SPAWN,
    START_PAD_Y,
    STAGE_HEIGHT,
    STAGE_TERRAINS,
    STAGE_WIDTH,
  } from "./stage-layout";

  let {
    debugPolygons = [],
  }: {
    debugPolygons?: ReadonlyArray<ReadonlyArray<Point2D>>;
  } = $props();

  const terrainPaths = STAGE_TERRAINS.map(
    (polyline) =>
      `M ${polyline.points.map((point) => `${point.x} ${point.y}`).join(" L ")}${polyline.closed ? " Z" : ""}`,
  );
</script>

<svg
  aria-hidden="true"
  class="pogo-stage"
  height={STAGE_HEIGHT}
  viewBox="0 0 {STAGE_WIDTH} {STAGE_HEIGHT}"
  width={STAGE_WIDTH}
>
  {#each terrainPaths as d, index (index)}
    <path class="pogo-terrain" {d} data-terrain />
  {/each}

  {#each debugPolygons as polygon, index (index)}
    <polygon
      class="pogo-debug-terrain"
      points={polygon.map((point) => `${point.x},${point.y}`).join(" ")}
    />
  {/each}

  <line
    class="pogo-start-pad"
    stroke-width="4"
    x1={SPAWN.x - 80}
    x2={SPAWN.x + 80}
    y1={START_PAD_Y}
    y2={START_PAD_Y}
  />
  <text class="pogo-label" x={SPAWN.x - 65} y={START_PAD_Y - 18}>START</text>
  <text class="pogo-label pogo-label-note" x="560" y="2280">SLOPE 30°</text>
  <text class="pogo-label pogo-label-note" x="1020" y="2090">STEPS</text>
  <text class="pogo-label pogo-label-note" x="1620" y="1900">CURVE</text>
  <text class="pogo-label pogo-label-note" x="2380" y="1760">GAP</text>
  <text class="pogo-label pogo-label-note" x="2770" y="1620">CLIFF CLIMB</text>
  <text class="pogo-label pogo-label-note" x="2360" y="1210">OVERHANG</text>
  <text class="pogo-label" x="350" y="2320">285° BOOST →</text>

  <rect
    class="pogo-goal-zone"
    height="20"
    width={GOAL_ZONE.maxX - GOAL_ZONE.minX}
    x={GOAL_ZONE.minX}
    y={GOAL_ZONE.maxY - 20}
  />
  <line
    class="pogo-flag-pole"
    stroke-width="3"
    x1={GOAL_ZONE.maxX - 60}
    x2={GOAL_ZONE.maxX - 60}
    y1={GOAL_ZONE.minY}
    y2={GOAL_SURFACE_Y}
  />
  <circle
    class="pogo-flag-base"
    cx={GOAL_ZONE.maxX - 60}
    cy={GOAL_SURFACE_Y}
    r="6"
  />
  <polygon
    class="pogo-flag"
    points="{GOAL_ZONE.maxX - 60},{GOAL_ZONE.minY} {GOAL_ZONE.maxX -
      8},{GOAL_ZONE.minY + 17} {GOAL_ZONE.maxX - 60},{GOAL_ZONE.minY + 35}"
  />
  <text class="pogo-label" x={GOAL_ZONE.minX + 10} y={GOAL_ZONE.maxY - 35}
    >GOAL</text
  >
</svg>
