<script lang="ts">
  import clipboard from "@tabler/icons/outline/clipboard.svg?url";
  import CopyButton from "./copy-button.svelte";

  let { slug }: { slug: string } = $props();
</script>

{#key slug}
  <CopyButton
    icon={clipboard}
    label="Markdown をコピー"
    text={() =>
      import("../log/article-source").then((module) =>
        module.loadCopyMarkdown(slug),
      )}
  />
{/key}
