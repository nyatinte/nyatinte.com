<script lang="ts">
  import externalLink from "@tabler/icons/outline/external-link.svg?url";
  import type {
    Favorite,
    FavoriteLink,
    GalleryImage,
  } from "../../favorites/favorites";
  import { favoriteOrbTransitionName } from "../../favorites/view-transition";
  import { favoriteImageSrcSet } from "../../favorites/image-variants";

  let { favorite }: { favorite: Favorite } = $props();
</script>

{#snippet renderLines(lines: Array<string>)}
  <div class="lines">
    {#each lines as line, index (index)}
      <p>{line}</p>
    {/each}
  </div>
{/snippet}

{#snippet renderGallery(images: Array<GalleryImage>)}
  <div class="gallery">
    {#each images as image (image.src)}
      <figure class="gallery-item">
        <div class="gallery-frame">
          <img
            alt={image.alt}
            decoding="async"
            height={image.height}
            loading="lazy"
            sizes="(min-width: 720px) 312px, 85vw"
            src={image.src}
            srcset={favoriteImageSrcSet(image)}
            width={image.width}
          />
        </div>
        {#if image.caption || image.credit}
          <figcaption>
            {#if image.caption}
              <span class="caption">{image.caption}</span>
            {/if}
            {#if image.credit}
              <span class="credit">
                <span>{image.credit.notice}</span>
                <a
                  href={image.credit.sourceUrl}
                  rel="noopener noreferrer"
                  target="_blank">画像の出典</a
                >
              </span>
            {/if}
          </figcaption>
        {/if}
      </figure>
    {/each}
  </div>
{/snippet}

{#snippet renderLinks(links: Array<FavoriteLink>)}
  <ul class="links">
    {#each links as link (link.href)}
      {@const external = link.href.startsWith("https://")}
      <li>
        <a
          class:link-card={Boolean(link.thumbnail)}
          data-sveltekit-reload={link.href === "/pogo" ? true : undefined}
          href={link.href}
          rel={external ? "noopener noreferrer" : undefined}
          target={external ? "_blank" : undefined}
        >
          {#if link.thumbnail}
            <span class="link-thumb">
              <img
                alt={link.thumbnail.alt}
                class="link-thumb-img"
                decoding="async"
                height={link.thumbnail.height}
                loading="lazy"
                sizes="(min-width: 720px) 640px, 90vw"
                src={link.thumbnail.src}
                srcset={favoriteImageSrcSet(link.thumbnail)}
                width={link.thumbnail.width}
              />
            </span>
            <span class="link-card-label">
              <span>{link.label}</span>
              {#if external}
                <span
                  aria-hidden="true"
                  class="external"
                  style:mask-image={`url("${externalLink}")`}
                ></span>
              {/if}
            </span>
          {:else}
            {link.label}
            {#if external}
              <span
                aria-hidden="true"
                class="external"
                style:mask-image={`url("${externalLink}")`}
              ></span>
            {/if}
          {/if}
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

<main class="favorite">
  <p class="back">
    <a href="/favorites">好きなものへ</a>
  </p>
  <div class="orb-stage">
    <div
      class="orb"
      style:view-transition-name={favoriteOrbTransitionName(favorite.slug)}
    >
      <img
        alt={favorite.image.alt}
        decoding="async"
        height={favorite.image.height}
        sizes="256px"
        src={favorite.image.src}
        srcset={favoriteImageSrcSet(favorite.image)}
        width={favorite.image.width}
      />
    </div>
    {#if favorite.sticker}
      <img
        alt={favorite.sticker.alt}
        class="sticker"
        decoding="async"
        height={favorite.sticker.height}
        sizes="112px"
        src={favorite.sticker.src}
        srcset={favoriteImageSrcSet(favorite.sticker)}
        width={favorite.sticker.width}
      />
    {/if}
  </div>
  <h1>{favorite.title}</h1>
  {#if favorite.lines?.length}
    {@render renderLines(favorite.lines)}
  {/if}
  {#if favorite.record}
    <section class="record">
      <p class="record-text">{favorite.record.text}</p>
      <a
        class="record-link"
        href={favorite.record.video.href}
        rel="noopener noreferrer"
        target="_blank"
      >
        <img
          alt={favorite.record.image.alt}
          decoding="async"
          height={favorite.record.image.height}
          loading="lazy"
          sizes="(min-width: 720px) 640px, 90vw"
          src={favorite.record.image.src}
          srcset={favoriteImageSrcSet(favorite.record.image)}
          width={favorite.record.image.width}
        />
        <span class="record-label">
          <cite>{favorite.record.video.label}</cite>
          <span
            aria-hidden="true"
            class="external"
            style:mask-image={`url("${externalLink}")`}
          ></span>
        </span>
      </a>
    </section>
  {/if}
  {#if favorite.gallery?.length}
    {@render renderGallery(favorite.gallery)}
  {/if}
  {#if favorite.sections?.length}
    {#each favorite.sections as section (section.heading)}
      <section class="section">
        <h2>{section.heading}</h2>
        {#if section.lines?.length}
          {@render renderLines(section.lines)}
        {/if}
        {#if section.gallery?.length}
          {@render renderGallery(section.gallery)}
        {/if}
        {#if section.links?.length}
          {@render renderLinks(section.links)}
        {/if}
      </section>
    {/each}
  {/if}
  {#if favorite.links?.length}
    {@render renderLinks(favorite.links)}
  {/if}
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
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    color: inherit;
  }

  .orb-stage {
    position: relative;
    inline-size: 100%;
    max-inline-size: 16rem;
    margin-inline: auto;
  }

  .orb {
    display: grid;
    place-items: center;
    inline-size: 100%;
    aspect-ratio: 1;
    overflow: hidden;
    background:
      radial-gradient(
        circle at 30% 25%,
        rgb(255 255 255 / 45%),
        transparent 62%
      ),
      linear-gradient(180deg, var(--home-far-ice), var(--home-glacier));
    border: 1px solid var(--home-nav-border);
    border-radius: 50%;
  }

  .orb img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }

  .sticker {
    position: absolute;
    inset-block-end: -0.75rem;
    inset-inline-end: -1.5rem;
    inline-size: clamp(4.5rem, 30%, 7rem);
    block-size: auto;
    pointer-events: none;
    user-select: none;
    transform: rotate(8deg);
  }

  h1 {
    margin: 1.5rem 0 1rem;
    font-size: clamp(2rem, 1.5rem + 2vw, 3.2rem);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.04em;
  }

  .lines {
    display: grid;
    gap: 0.75rem;
    margin: 0 0 1.5rem;
  }

  .lines p {
    margin: 0;
    font-size: 1.05rem;
    line-height: 1.7;
  }

  .section {
    margin-block-start: 2.25rem;
  }

  .section h2 {
    margin: 0 0 1rem;
    font-size: clamp(1.25rem, 1.1rem + 0.8vw, 1.6rem);
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: -0.02em;
  }

  .record {
    margin: 0 0 2rem;
  }

  .record-text {
    margin: 0 0 0.75rem;
  }

  .record-link {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    color: inherit;
    text-decoration: none;
    background: var(--home-nav-background);
    border: 1px solid var(--home-nav-border);
    border-radius: 0.75rem;
  }

  .record-link img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }

  .record-label {
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
    min-block-size: 44px;
    padding: 0.6rem 1rem;
    line-height: 1.45;
  }

  .record-label cite {
    font-style: normal;
  }

  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: 1rem;
    margin: 0 0 1.5rem;
  }

  .gallery-item {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 0;
  }

  .gallery-frame {
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--home-glacier-highlight);
    border: 1px solid var(--home-nav-border);
    border-radius: 1rem;
  }

  .gallery-frame img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    max-block-size: 100%;
    object-fit: contain;
  }

  .gallery:has(> :nth-child(2)) .gallery-frame {
    aspect-ratio: 4 / 3;
  }

  .gallery:has(> :nth-child(2)) .gallery-frame img {
    block-size: 100%;
  }

  figcaption {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .caption {
    font-weight: 600;
  }

  .credit {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.5rem;
    align-items: center;
    font-size: 0.75rem;
    opacity: 0.85;
  }

  .credit a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-inline-size: 44px;
    min-block-size: 44px;
    margin-block: -0.5rem;
    color: inherit;
    text-underline-offset: 0.2em;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0;
    margin: 0;
    list-style: none;
  }

  .links a {
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
    min-block-size: 44px;
    padding-inline: 1rem;
    color: inherit;
    text-decoration: none;
    background: var(--home-nav-background);
    border: 1px solid var(--home-nav-border);
    border-radius: 999px;
  }

  .links li:has(> .link-card) {
    inline-size: min(100%, 20rem);
  }

  .links a.link-card {
    display: flex;
    flex-direction: column;
    gap: 0;
    align-items: stretch;
    inline-size: 100%;
    padding: 0;
    overflow: hidden;
    border-radius: 1rem;
  }

  .link-thumb {
    display: block;
    background: var(--home-glacier-highlight);
    border-block-end: 1px solid var(--home-nav-border);
  }

  .link-thumb-img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    object-fit: contain;
  }

  .link-card-label {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    justify-content: space-between;
    min-block-size: 44px;
    padding: 0.6rem 0.85rem;
    font-size: 0.9rem;
    line-height: 1.45;
  }

  .credit a:hover,
  .links a:hover,
  .record-link:hover {
    color: var(--home-accent);
  }

  .links a:hover,
  .record-link:hover {
    border-color: var(--home-accent);
  }

  .back a:focus-visible,
  .credit a:focus-visible,
  .links a:focus-visible,
  .record-link:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 3px;
  }

  .external {
    flex-shrink: 0;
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
