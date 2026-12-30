<script lang="ts">
  import { page } from "$app/state";
  import { logRssPath } from "../log/constants";
  import { navAriaCurrent } from "../navigation-current";
</script>

<footer class="site-footer">
  <nav aria-label="フッターナビゲーション">
    <a aria-current={navAriaCurrent(page.url.pathname, "/log")} href="/log"
      >ログ</a
    >
    <a aria-current={navAriaCurrent(page.url.pathname, "/works")} href="/works"
      >作ったもの</a
    >
    <a
      aria-current={navAriaCurrent(page.url.pathname, "/favorites")}
      href="/favorites">好きなもの</a
    >
    <a
      data-sveltekit-preload-data="off"
      data-sveltekit-reload
      href={logRssPath}
      type="application/rss+xml">RSS</a
    >
    <a href="https://github.com/nyatinte" rel="noopener noreferrer">GitHub</a>
    <a href="https://x.com/nyatinte" rel="noopener noreferrer">X</a>
  </nav>
  <span>© nyatinte</span>
</footer>

<style>
  @layer components {
    .site-footer {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 1rem;
      align-items: center;
      justify-content: space-between;
      padding: 0.5rem clamp(1.25rem, 6vw, 6rem) 1rem;
      font-size: 0.82rem;
      color: inherit;
      background: var(--home-background);
      border-block-start: 1px solid var(--home-nav-border);
    }

    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0 1.1rem;
      align-items: center;
    }

    a {
      display: inline-flex;
      align-items: center;
      min-block-size: 2.75rem;
      color: inherit;
      text-decoration-thickness: 1px;
      text-underline-offset: 0.18em;
    }

    a:hover {
      color: var(--home-accent);
    }

    a:focus-visible {
      outline: 2px solid currentcolor;
      outline-offset: 4px;
    }

    @media (width <= 700px) {
      .site-footer {
        flex-direction: column;
        align-items: flex-start;
        padding-block-end: calc(max(1rem, env(safe-area-inset-bottom)) + 5rem);
      }
    }
  }
</style>
