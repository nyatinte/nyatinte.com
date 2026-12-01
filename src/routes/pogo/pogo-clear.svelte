<script lang="ts">
  import { formatRunTime } from "../../lib/pogo/run-timer";

  let {
    bestTimeMs,
    elapsedMs,
  }: {
    bestTimeMs: number | null;
    elapsedMs: number;
  } = $props();
</script>

<div aria-live="polite" class="pogo-clear" role="status">
  <h2>クリア</h2>
  <p>タイム {formatRunTime(elapsedMs)}</p>
  {#if bestTimeMs !== null}
    <p>ベスト {formatRunTime(bestTimeMs)}</p>
  {/if}
</div>
