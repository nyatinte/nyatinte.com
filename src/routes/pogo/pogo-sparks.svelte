<script lang="ts">
  import {
    BOOST_BURST_DURATION_MS,
    BOOST_BURST_PARTICLE_COUNT,
  } from "../../lib/pogo/constants";

  let {
    active,
    burstActive = false,
    burstId = 0,
  }: {
    active: boolean;
    burstActive?: boolean;
    burstId?: number;
  } = $props();
  const sparks = [0, 1, 2, 3, 4, 5, 6, 7];
  const burstSparks = Array.from(
    { length: BOOST_BURST_PARTICLE_COUNT },
    (_, index) => index,
  );
</script>

<div
  aria-hidden="true"
  class="pogo-sparks"
  data-active={active}
  data-burst-active={burstActive}
>
  {#if active}
    {#each sparks as index (index)}
      <span class="pogo-spark" style:--spark-index={index}></span>
    {/each}
  {/if}
  {#if burstActive}
    {#key burstId}
      {#each burstSparks as index (index)}
        <span
          class="pogo-burst-spark"
          style:--burst-count={BOOST_BURST_PARTICLE_COUNT}
          style:--burst-duration="{BOOST_BURST_DURATION_MS}ms"
          style:--burst-index={index}
        ></span>
      {/each}
    {/key}
  {/if}
</div>
