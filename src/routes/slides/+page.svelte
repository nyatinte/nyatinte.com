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
      {#each data.decks as deck, index (deck.id)}
        <li>
          {#if deck.image}
            <img
              alt={`${deck.title} の表紙`}
              height="630"
              loading={index < 2 ? "eager" : "lazy"}
              src={deck.image}
              width="1200"
            />
          {/if}
          <LogDate date={deck.date} />
          <a href={`/slides/${deck.id}`}>{deck.title}</a>
          <p>{deck.description}</p>
        </li>
      {/each}
    </ol>
  {/if}
</main>

<style>
  .slides-index {
    width: min(64rem, calc(100% - 2.5rem));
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
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
    gap: 3rem 2.25rem;
    padding: 0;
    margin: 2.5rem 0 0;
    list-style: none;
  }

  li {
    position: relative;
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    margin-block-end: 0.9rem;
    border: 1px solid var(--home-nav-border);
    border-radius: 2px;
  }

  a {
    display: block;
    margin-block: 0.25rem;
    font-size: 1.25rem;
    line-height: 1.4;
    color: inherit;
    word-break: auto-phrase;
  }

  a::after {
    position: absolute;
    inset: 0;
    content: "";
  }

  a:hover {
    color: var(--home-accent);
  }

  a:focus-visible {
    outline: none;
  }

  a:focus-visible::after {
    outline: 2px solid currentcolor;
    outline-offset: 6px;
  }

  li p {
    margin: 0;
  }
</style>
