<script lang="ts">
  import externalLink from "@tabler/icons/outline/external-link.svg?url";
  import type { Favorite } from "../../favorites/favorites";
  import { favoriteOrbTransitionName } from "../../favorites/view-transition";

  let { favorite }: { favorite: Favorite } = $props();
</script>

<main class="favorite">
  <p class="back">
    <a href="/favorites">好きなものへ</a>
  </p>
  <div
    class="orb"
    style:view-transition-name={favoriteOrbTransitionName(favorite.slug)}
  >
    <img
      alt={favorite.image.alt}
      height={favorite.image.height}
      src={favorite.image.src}
      width={favorite.image.width}
    />
  </div>
  <h1>{favorite.title}</h1>
  <p class="comment">{favorite.comment}</p>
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
          height={favorite.record.image.height}
          loading="lazy"
          src={favorite.record.image.src}
          width={favorite.record.image.width}
        />
        <span class="record-label">
          {favorite.record.video.label}
          <span
            aria-hidden="true"
            class="external"
            style:mask-image={`url("${externalLink}")`}
          ></span>
        </span>
      </a>
    </section>
  {/if}
  <ul class="links">
    {#each favorite.links as link (link.href)}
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

  .orb {
    display: grid;
    place-items: center;
    inline-size: 100%;
    max-inline-size: 16rem;
    aspect-ratio: 1;
    margin-inline: auto;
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

  h1 {
    margin: 1.5rem 0 1rem;
    font-size: clamp(2rem, 1.5rem + 2vw, 3.2rem);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.04em;
  }

  .comment {
    margin: 0 0 2rem;
    font-size: 1.05rem;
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
    padding-inline: 1rem;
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

  .links a:hover,
  .record-link:hover {
    color: var(--home-accent);
    border-color: var(--home-accent);
  }

  .links a:focus-visible,
  .record-link:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 3px;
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
