<script lang="ts">
  import PageMeta from "../../../lib/components/page-meta.svelte";
  import WorkDetail from "../../../lib/components/works/work-detail.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const title = $derived(`${data.work.title} | nyatinte.com`);
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.work.summary}
  image={data.image}
  {title}
/>

<WorkDetail adjacent={data.adjacent} work={data.work} />
