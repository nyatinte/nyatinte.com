<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<div class="article-timeline">
  <ol class="timeline-list" role="list">
    {@render children()}
  </ol>
</div>

<style>
  .article-timeline {
    min-inline-size: 0;
    margin: 2rem 0;
  }
  .article-timeline .timeline-list {
    padding: 0;
    margin: 0;
    list-style: none;
  }
</style>
