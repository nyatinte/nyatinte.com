<script lang="ts">
  import "../../lib/styles/page-shell.css";

  let { children } = $props();
</script>

<div class="page-shell">
  {@render children()}
</div>
