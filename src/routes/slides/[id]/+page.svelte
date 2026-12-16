<script lang="ts">
  import SlideViewer from "../../../lib/slides/SlideViewer.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#key data.id}
  <SlideViewer
    component={data.component}
    theme={data.theme}
    title={data.title}
  />
{/key}
