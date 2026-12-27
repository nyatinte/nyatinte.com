<script lang="ts">
  import linkIcon from "@tabler/icons/outline/link.svg?url";
  import ArticleShare from "../../../lib/components/article-share.svelte";
  import ArticleToc from "../../../lib/components/article-toc.svelte";
  import CopyMdxButton from "../../../lib/components/copy-mdx-button.svelte";
  import JsonLd from "../../../lib/components/json-ld.svelte";
  import LogDate from "../../../lib/components/log-date.svelte";
  import PageMeta from "../../../lib/components/page-meta.svelte";
  import RssLink from "../../../lib/components/rss-link.svelte";
  import { articleComponent } from "../../../lib/log/components";
  import {
    articleDateTransitionName,
    articleTransitionName,
  } from "../../../lib/log/view-transition";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const previewEdit = __PREVIEW_EDIT__;
  const title = $derived(`${data.article.title} | nyatinte.com`);
  const Body = $derived(articleComponent(data.article.slug));
</script>

<JsonLd graphs={data.jsonLd} />
<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.article.description}
  image={data.image}
  ogType="article"
  {title}
/>

<div class="layout">
  <main class="article">
    <div class="article-header">
      <p class="back"><a href="/log">ログへ</a></p>
      <h1 style:view-transition-name={articleTransitionName(data.article.slug)}>
        {data.article.title}
      </h1>
      <div class="article-meta">
        <div class="dates">
          <LogDate
            date={data.article.date}
            transitionName={articleDateTransitionName(data.article.slug)}
            showRelative
          />
          {#if data.article.updated}
            <p class="updated">
              更新
              <LogDate date={data.article.updated} showRelative />
            </p>
          {/if}
        </div>
        <CopyMdxButton source={data.copyMarkdown} />
      </div>
    </div>
    <div class="article-body">
      {#if previewEdit}
        {#await import("../../../lib/components/preview-edit.svelte") then { default: PreviewEdit }}
          {#key data.article.slug}
            <PreviewEdit
              slug={data.article.slug}
              source={data.article.source}
            />
          {/key}
        {/await}
      {/if}
      <p class="description">{data.article.description}</p>
      {#if Body}
        <div class="prose" style:--heading-anchor-icon={`url("${linkIcon}")`}>
          <Body />
        </div>
      {/if}
      <div class="article-actions">
        <ArticleShare title={data.article.title} url={data.canonicalUrl} />
        <RssLink subdued />
      </div>
    </div>
  </main>
  {#if data.headings.length}
    <ArticleToc headings={data.headings} />
  {/if}
</div>

<style>
  .layout {
    position: relative;
  }
  .article {
    width: min(40rem, calc(100vw - 2.5rem));
    padding-block: 0.5rem 4rem;
    margin-inline: auto;
  }

  .article-header,
  .article-body {
    grid-column: 2;
    width: min(40rem, calc(100vw - 2.5rem));
    margin-inline: auto;
  }

  .back {
    margin: 0 0 1.5rem;
  }

  .back a {
    display: inline-flex;
    align-items: center;
    min-block-size: 2.75rem;
    color: inherit;
  }

  .updated {
    margin: 0.35rem 0 0;
    font-size: 0.9rem;
  }

  h1 {
    margin: 0.6rem 0 0.5rem;
    font-size: clamp(2rem, 1.5rem + 2vw, 3.2rem);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.04em;
  }

  .article-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    align-items: center;
    justify-content: space-between;
    margin-block-end: 1rem;
  }

  .dates {
    min-width: 0;
  }

  @media (width <= 706px) {
    .article-body {
      padding-inline-end: 2rem;
    }
  }

  .description {
    margin: 0 0 2rem;
    font-size: 1.05rem;
  }

  .article-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1rem;
    align-items: center;
    justify-content: space-between;
    padding-block-start: 1.5rem;
    margin-block-start: 2.5rem;
    border-block-start: 1px solid var(--home-nav-border);
  }

  .article-actions :global(.rss) {
    margin-inline-start: auto;
  }

  .prose {
    font-size: 1rem;
    line-height: 1.8;
  }

  .prose :global(p),
  .prose :global(ul),
  .prose :global(ol),
  .prose :global(pre),
  .prose :global(blockquote) {
    margin: 0 0 1rem;
  }

  .prose :global(table) {
    width: 100%;
    margin: 0 0 1rem;
    border-collapse: collapse;
    font-size: 0.9rem;
  }

  .prose :global(th),
  .prose :global(td) {
    padding: 0.5rem 0.6rem;
    text-align: start;
    vertical-align: top;
    border-block-end: 1px solid var(--home-nav-border);
  }

  .prose :global(th) {
    font-weight: 600;
    background: var(--home-nav-background);
  }

  .prose :global(h2),
  .prose :global(h3) {
    margin: 2rem 0 0.7rem;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: -0.03em;
    scroll-margin-block-start: 6rem;
  }

  .prose :global(h2) {
    font-size: clamp(1.35rem, 1.2rem + 0.5vw, 1.65rem);
  }

  .prose :global(h3) {
    font-size: clamp(1.125rem, 1.05rem + 0.3vw, 1.25rem);
  }

  .prose :global(.heading-anchor) {
    display: inline-block;
    inline-size: 0.8em;
    block-size: 0.8em;
    margin-inline-start: 0.4em;
    text-decoration: none;
    background-color: currentcolor;
    opacity: 0;
    mask-image: var(--heading-anchor-icon);
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  .prose :global(h2:hover .heading-anchor),
  .prose :global(h3:hover .heading-anchor),
  .prose :global(h2:focus-within .heading-anchor),
  .prose :global(h3:focus-within .heading-anchor) {
    opacity: 0.45;
  }

  .prose :global(.heading-anchor:focus-visible) {
    opacity: 0.45;
    outline: 2px solid currentcolor;
    outline-offset: 2px;
  }

  @media (hover: none) {
    .prose :global(.heading-anchor) {
      opacity: 0.45;
    }
  }

  @media (forced-colors: active) {
    .prose :global(.heading-anchor) {
      forced-color-adjust: none;
      background-color: CanvasText;
    }
  }

  .prose :global(a) {
    color: inherit;
  }

  .prose :global(a:not(.heading-anchor)) {
    color: var(--home-accent);
    text-decoration-line: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.18em;
  }

  .prose :global(a:not(.heading-anchor):hover),
  .prose :global(a:not(.heading-anchor):focus-visible) {
    text-decoration-thickness: 2px;
  }

  .prose :global(code) {
    padding: 0.1em 0.3em;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    background: var(--home-nav-background);
    border-radius: 0.3rem;
  }

  .prose :global(pre) {
    padding: 1rem;
    overflow: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    background: var(--home-nav-background);
    border-radius: 0.6rem;
  }

  .prose :global(pre code) {
    padding: 0;
    background: transparent;
  }

  .prose :global(img) {
    max-inline-size: 100%;
    block-size: auto;
  }

  @media (width >= 1150px) {
    .layout {
      display: grid;
      grid-template-columns: minmax(1rem, 1fr) minmax(0, 40rem) minmax(
          10rem,
          14rem
        ) minmax(1rem, 1fr);
      column-gap: 2rem;
    }

    .article {
      display: contents;
    }

    .article-header {
      grid-row: 1;
      padding-block-start: 0.5rem;
    }

    .article-body {
      grid-row: 2;
      padding-block-end: 4rem;
    }
  }

  :global(html) {
    scroll-behavior: smooth;
  }

  @media (prefers-reduced-motion: reduce) {
    :global(html) {
      scroll-behavior: auto;
    }
  }

  a:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 4px;
  }
</style>
