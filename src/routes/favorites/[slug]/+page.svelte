<script lang="ts">
  import FavoriteDetailBubble from "../../../lib/components/favorites/favorite-detail-bubble.svelte";
  import FavoriteDetailStandard from "../../../lib/components/favorites/favorite-detail-standard.svelte";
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

{#if data.variant === "c"}
  <FavoriteDetailBubble favorite={data.favorite} variant={data.variant} />
{:else}
  <FavoriteDetailStandard favorite={data.favorite} variant={data.variant} />
{/if}
