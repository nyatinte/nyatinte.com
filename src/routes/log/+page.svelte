<script lang="ts">
  import { page } from "$app/state";
  import IceFloe from "../../lib/components/ice-floe.svelte";
  import JsonLd from "../../lib/components/json-ld.svelte";
  import LogArticleTitle from "../../lib/components/log-article-title.svelte";
  import LogDate from "../../lib/components/log-date.svelte";
  import LogSearch from "../../lib/components/log-search.svelte";
  import PageMeta from "../../lib/components/page-meta.svelte";
  import Pagination from "../../lib/components/pagination.svelte";
  import RssLink from "../../lib/components/rss-link.svelte";
  import { logDescription, logTitle } from "../../lib/log/constants";
  import { logPageTitle } from "../../lib/log/pagination";
  import {
    articleDateTransitionName,
    articleTransitionName,
  } from "../../lib/log/view-transition";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const title = $derived(logPageTitle(data.currentPage));
  const searching = $derived(
    (page.url.searchParams.get("q") ?? "").trim() !== "",
  );
</script>

<JsonLd graphs={data.jsonLd} />
<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={logDescription}
  image={data.image}
  {title}
/>

<div aria-hidden="true" class="sky"></div>

<main class="log-index">
  <h1>{logTitle}</h1>
  <p class="lead">{logDescription}</p>
  <div class="subscribe"><RssLink /></div>
  <LogSearch />
  {#if !searching}
    {#if data.articles.length === 0}
      <p>記事はまだありません。</p>
    {:else}
      <!-- Safari drops the list role when list-style is none. -->
      <ol role="list">
        {#each data.articles as article, index (article.slug)}
          {@const featured = data.currentPage === 1 && index === 0}
          <li class:featured>
            <IceFloe {index} large={featured} />
            {#if article.image}
              <img
                alt=""
                fetchpriority={featured ? "high" : undefined}
                height="630"
                loading={index === 0 ? "eager" : "lazy"}
                src={article.image}
                width="1200"
              />
            {/if}
            <div class="summary">
              <LogDate
                date={article.date}
                transitionName={articleDateTransitionName(article.slug)}
              />
              <LogArticleTitle
                href={`/log/${article.slug}`}
                title={article.title}
                transitionName={articleTransitionName(article.slug)}
              />
              {#if featured}
                <p>{article.description}</p>
              {/if}
            </div>
          </li>
        {/each}
      </ol>
      {#if data.totalPages > 1}
        <Pagination
          currentPage={data.currentPage}
          totalPages={data.totalPages}
        />
      {/if}
    {/if}
  {/if}
</main>

<style>
  :global(.page-shell:has(.log-index)),
  :global(.page-shell:has(.log-index) ~ .site-footer) {
    --log-sea: light-dark(oklch(79% 0.057 219deg), var(--home-sea));

    isolation: isolate;
    background: var(--log-sea);
  }

  .sky {
    position: absolute;
    inset: 0 0 auto;
    z-index: -1;
    block-size: min(44rem, 100%);
    background: var(--home-background);
    mask-image: linear-gradient(#000 14rem, transparent);
  }

  .log-index {
    width: min(66rem, calc(100% - 2.5rem));
    padding-block: 1rem 4rem;
    margin-inline: auto;
  }

  .log-index > :global(.log-search) {
    max-inline-size: 40rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(2.5rem, 2rem + 2vw, 4rem);
    font-weight: 400;
    line-height: 1.1;
    letter-spacing: -0.05em;
  }

  .lead {
    margin: 0.8rem 0 1rem;
    font-size: 1.05rem;
    word-break: auto-phrase;
    text-wrap: pretty;
    overflow-wrap: anywhere;
  }

  .subscribe {
    margin: 0 0 2.5rem;
  }

  ol {
    display: grid;
    gap: 1.5rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  li {
    position: relative;
    isolation: isolate;
    display: grid;
    gap: 1rem;
    align-items: center;
    min-inline-size: 0;
    padding: 1.25rem 1.3rem 1.5rem;
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    border-radius: 0.3rem;
  }

  .summary {
    min-inline-size: 0;

    /* Lightning CSS は light-dark() を :root で確定させるため、color-scheme では切り替わらない。 */
    --home-foreground: oklch(34.54% 0.0403 233.17deg);
    --home-accent: oklch(48% 0.13 34.54deg);
    --home-background: oklch(97.25% 0.0113 217.54deg);

    color: var(--home-foreground);
  }

  li :global(h2) {
    margin: 0.15rem 0 0;
    font-size: 1.1rem;
    line-height: 1.4;
  }

  li :global(h2 a) {
    min-block-size: 0;
    text-decoration-line: none;
  }

  li:hover :global(h2 a) {
    text-decoration-line: underline;
  }

  li :global(h2 a)::after {
    position: absolute;
    inset: 0;
    content: "";
  }

  li :global(.date) {
    z-index: 1;
  }

  li p {
    margin: 0.5rem 0 0;
    word-break: auto-phrase;
    text-wrap: pretty;
    overflow-wrap: anywhere;
  }

  .featured {
    padding: 1.7rem 1.5rem 2.75rem;
  }

  @media (width <= 700px) {
    li:not(.featured) {
      inline-size: 96%;
    }

    li:not(.featured):has(img) {
      grid-template-columns: minmax(0, 1fr) 6.8rem;
    }

    li:not(.featured):nth-child(even) {
      justify-self: end;
    }

    li:not(.featured) img {
      order: 1;
    }
  }

  @media (width > 700px) {
    ol {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      gap: 2.75rem 1.5rem;
      align-items: start;
    }

    li {
      grid-column: span 6;
      padding: 1.9rem 2rem 2.9rem;
    }

    .featured {
      grid-column: 1 / -1;
      padding: 2.6rem 3rem;
    }

    .featured:has(img) {
      grid-template-columns: 1.35fr 1fr;
      gap: 2rem;
    }

    .featured ~ li:nth-child(odd) {
      margin-block-start: 3.5rem;
    }

    .featured ~ li:nth-child(4n) {
      grid-column: 2 / 7;
    }

    .featured ~ li:nth-child(4n + 1) {
      grid-column: 7 / 12;
      margin-block-start: 2rem;
    }

    li:first-child:not(.featured) ~ li:nth-child(even) {
      margin-block-start: 3.5rem;
    }

    li :global(h2) {
      font-size: 1.25rem;
    }

    .featured :global(h2) {
      font-size: 1.9rem;
    }
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    li {
      transition: translate 500ms cubic-bezier(0.2, 0.9, 0.3, 1);
    }

    li:hover {
      translate: 0 -5px;
    }
  }

  @media (forced-colors: active) {
    li {
      border: 1px solid CanvasText;
    }
  }
</style>
