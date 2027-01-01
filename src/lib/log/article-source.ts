import { stripSvelteBlocks } from "./strip-svelte-blocks";

const sources = import.meta.glob<string>("../../content/log/*/index.md", {
  import: "default",
  query: "?raw",
});

export async function loadCopyMarkdown(slug: string) {
  const load = sources[`../../content/log/${slug}/index.md`];
  if (!load) {
    return;
  }
  return stripSvelteBlocks(await load());
}
