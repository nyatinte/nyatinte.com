<script lang="ts">
  import FavoriteDetail from "../../../lib/components/favorites/favorite-detail.svelte";
  import PageMeta from "../../../lib/components/page-meta.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const title = $derived(`${data.favorite.title} | nyatinte.com`);
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.favorite.comment}
  image={data.image}
  {title}
/>

<FavoriteDetail favorite={data.favorite} />
