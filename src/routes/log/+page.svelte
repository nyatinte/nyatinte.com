<script lang="ts">
  import { page } from "$app/state";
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
  const featuredImage = $derived(
    data.currentPage === 1 && !searching ? data.articles[0]?.image : undefined,
  );
</script>

<JsonLd graphs={data.jsonLd} />
<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={logDescription}
  image={data.image}
  {title}
/>

<svelte:head>
  {#if featuredImage}
    <link as="image" fetchpriority="high" href={featuredImage} rel="preload" />
  {/if}
</svelte:head>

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
            {#if article.image}
              <img
                alt={article.title}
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
  .log-index {
    width: min(60rem, calc(100% - 2.5rem));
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
    gap: 1.75rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  li {
    position: relative;
    display: grid;
    gap: 0.9rem 1rem;
    align-items: center;
    min-inline-size: 0;
  }

  img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    border: 1px solid var(--home-nav-border);
    border-radius: 0.5rem;
  }

  .summary {
    min-inline-size: 0;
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

  @media (width <= 700px) {
    li:not(.featured):has(img) {
      grid-template-columns: minmax(0, 1fr) 7.5rem;
    }

    li:not(.featured) img {
      order: 1;
    }

    .featured :global(h2) {
      font-size: 1.35rem;
    }
  }

  @media (width > 700px) {
    ol {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 3rem 2rem;
      align-items: start;
    }

    img {
      border-radius: 0.75rem;
    }

    li :global(h2) {
      font-size: 1.25rem;
    }

    .featured {
      grid-column: 1 / -1;
    }

    .featured:has(img) {
      grid-template-columns: 1.4fr 1fr;
      gap: 2rem;
    }

    .featured :global(h2) {
      font-size: 1.9rem;
    }
  }
</style>
