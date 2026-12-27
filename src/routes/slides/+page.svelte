<script lang="ts">
  import LogDate from "../../lib/components/log-date.svelte";
  import PageMeta from "../../lib/components/page-meta.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.description}
  image={data.image}
  title="スライド | nyatinte.com"
/>

<main class="slides-index">
  <h1>スライド</h1>
  {#if data.decks.length === 0}
    <p>スライドはまだありません。</p>
  {:else}
    <ol role="list">
      {#each data.decks as deck (deck.id)}
        <li>
          <LogDate date={deck.date} showRelative />
          <a href={`/slides/${deck.id}`}>{deck.title}</a>
          <p>{deck.description}</p>
        </li>
      {/each}
    </ol>
  {/if}
</main>

<style>
  .slides-index {
    width: min(40rem, calc(100% - 2.5rem));
    padding-block: 1rem 4rem;
    margin-inline: auto;
  }

  h1 {
    margin: 0;
    font-size: clamp(2.5rem, 2rem + 2vw, 4rem);
    font-weight: 400;
    line-height: 1.1;
    letter-spacing: -0.05em;
  }

  ol {
    display: grid;
    gap: 2rem;
    padding: 0;
    margin: 2rem 0 0;
    list-style: none;
  }

  li a {
    display: block;
    margin-block: 0.25rem;
    font-size: 1.25rem;
    color: inherit;
  }

  li p {
    margin: 0;
  }
</style>
