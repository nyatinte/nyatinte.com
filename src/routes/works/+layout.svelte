<script lang="ts">
  import "../../lib/styles/page-shell.css";

  let { children } = $props();
</script>

<div class="page-shell works-shell">
  {@render children()}
</div>

<style>
  @layer components {
    .works-shell {
      --works-mat: light-dark(
        oklch(97.47% 0.0106 196.98deg),
        oklch(27.5% 0.036 244deg)
      );
      --works-muted: light-dark(
        oklch(46% 0.032 233deg),
        oklch(78% 0.018 220deg)
      );
    }
  }
</style>
