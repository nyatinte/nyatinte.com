<script lang="ts">
  let { active }: { active: boolean } = $props();
  const sparks = [0, 1, 2, 3, 4, 5, 6, 7];
</script>

<div aria-hidden="true" class="pogo-sparks" data-active={active}>
  {#if active}
    {#each sparks as index (index)}
      <span class="pogo-spark" style:--spark-index={index}></span>
    {/each}
  {/if}
</div>
