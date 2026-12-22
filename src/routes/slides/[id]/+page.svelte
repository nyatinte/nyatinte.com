<script lang="ts">
  import PageMeta from "../../../lib/components/page-meta.svelte";
  import SlideViewer from "../../../lib/slides/SlideViewer.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const pageTitle = $derived(`${data.title} | nyatinte.com`);
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.description}
  image={data.image}
  title={pageTitle}
/>

{#key data.id}
  <SlideViewer component={data.component} deckId={data.id} />
{/key}
