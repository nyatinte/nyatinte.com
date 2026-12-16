<script lang="ts">
  import SlideViewer from "../../../lib/slides/SlideViewer.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<SlideViewer component={data.component} title={data.title} />
