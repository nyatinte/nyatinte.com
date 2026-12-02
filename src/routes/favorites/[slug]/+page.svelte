<script lang="ts">
  import externalLink from "@tabler/icons/outline/external-link.svg?url";
  import FavoriteImage from "../../../lib/components/favorite-image.svelte";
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

<main class="favorite">
  <p class="back"><a href="/favorites">好きなものへ</a></p>
  <h1>{data.favorite.title}</h1>
  <div class="image">
    <FavoriteImage image={data.favorite.image} />
  </div>
  <p class="comment">{data.favorite.comment}</p>
  <ul class="links">
    {#each data.favorite.links as link (link.href)}
      {@const external = link.href.startsWith("https://")}
      <li>
        <a
          href={link.href}
          rel={external ? "noopener noreferrer" : undefined}
          target={external ? "_blank" : undefined}
        >
          {link.label}
          {#if external}
            <span
              aria-hidden="true"
              class="external"
              style:mask-image={`url("${externalLink}")`}
            ></span>
          {/if}
        </a>
      </li>
    {/each}
  </ul>
</main>

<style>
  .favorite {
    width: min(40rem, calc(100% - 2.5rem));
    padding-block: 0.5rem 4rem;
    margin-inline: auto;
  }

  .back {
    margin: 0 0 1.5rem;
  }

  .back a {
    color: inherit;
  }

  h1 {
    margin: 0.6rem 0 1.25rem;
    font-size: clamp(2rem, 1.5rem + 2vw, 3.2rem);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.04em;
  }

  .image {
    margin-block-end: 1.25rem;
  }

  .comment {
    margin: 0 0 2rem;
    font-size: 1.05rem;
  }

  .links {
    display: grid;
    gap: 0.5rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .links a {
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
    color: inherit;
  }

  .links a:hover {
    color: var(--home-accent);
  }

  .links a:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 4px;
  }

  .external {
    inline-size: 0.8rem;
    block-size: 0.8rem;
    background-color: currentcolor;
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  @media (forced-colors: active) {
    .external {
      forced-color-adjust: none;
      background-color: CanvasText;
    }
  }
</style>
