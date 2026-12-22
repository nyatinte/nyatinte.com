<script lang="ts">
  import FavoriteDetail from "../../../lib/components/favorites/favorite-detail.svelte";
  import PageMeta from "../../../lib/components/page-meta.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const title = $derived(`${data.favorite.title} | nyatinte.com`);
  const description = $derived(
    data.favorite.lines?.[0] ??
      data.favorite.sections?.find((section) => section.lines?.length)
        ?.lines?.[0] ??
      data.favorite.title,
  );
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  {description}
  image={data.image}
  {title}
/>

<FavoriteDetail favorite={data.favorite} />
