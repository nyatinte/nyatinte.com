<script lang="ts">
  import github from "@tabler/icons/outline/brand-github.svg?url";
  import x from "@tabler/icons/outline/brand-x.svg?url";
  import heart from "@tabler/icons/outline/heart.svg?url";
  import house from "@tabler/icons/outline/home.svg?url";
  import layoutGrid from "@tabler/icons/outline/layout-grid.svg?url";
  import moonIcon from "@tabler/icons/outline/moon.svg?url";
  import notebook from "@tabler/icons/outline/notebook.svg?url";
  import sunIcon from "@tabler/icons/outline/sun.svg?url";
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import type { HomeTheme } from "../home-theme";
  import {
    type MobileKeyboardObserver,
    observeMobileKeyboard,
  } from "../mobile-keyboard";
  import { navAriaCurrent } from "../navigation-current";

  let {
    theme,
    toggleTheme,
  }: { theme: HomeTheme | null; toggleTheme: () => void } = $props();

  let isKeyboardOpen = $state(false);
  let keyboardObserver: MobileKeyboardObserver | null = null;

  $effect(() => {
    keyboardObserver = observeMobileKeyboard((open) => {
      isKeyboardOpen = open;
    });
    return () => {
      keyboardObserver?.destroy();
      keyboardObserver = null;
      isKeyboardOpen = false;
    };
  });

  afterNavigate(() => {
    keyboardObserver?.sync();
  });

  const isHome = $derived(page.url.pathname === "/");
  const logAriaCurrent = $derived(navAriaCurrent(page.url.pathname, "/log"));
  const isLog = $derived(logAriaCurrent !== undefined);
  const worksAriaCurrent = $derived(
    navAriaCurrent(page.url.pathname, "/works"),
  );
  const isWorks = $derived(worksAriaCurrent !== undefined);
  const favoritesAriaCurrent = $derived(
    navAriaCurrent(page.url.pathname, "/favorites"),
  );
  const isFavorites = $derived(favoritesAriaCurrent !== undefined);
  const themeIcon = $derived(theme === "dark" ? sunIcon : moonIcon);
  const themePressed = $derived(theme === null ? undefined : theme === "dark");
</script>

{#snippet socialLinks()}
  <a
    aria-label="GitHub"
    class="social-link"
    href="https://github.com/nyatinte"
    title="GitHub"
  >
    <span aria-hidden="true" class="icon" style:mask-image={`url("${github}")`}
    ></span>
    <span class="sr-only">GitHub</span>
  </a>
  <a
    aria-label="X: @nyatinte"
    class="social-link"
    href="https://x.com/nyatinte"
    title="X: @nyatinte"
  >
    <span aria-hidden="true" class="icon" style:mask-image={`url("${x}")`}
    ></span>
    <span class="sr-only">X: @nyatinte</span>
  </a>
{/snippet}

{#snippet themeToggle()}
  <button
    aria-label="テーマを切り替え"
    aria-pressed={themePressed}
    class="nav-theme"
    onclick={toggleTheme}
    title="テーマを切り替え"
    type="button"
  >
    <span
      aria-hidden="true"
      class="icon"
      style:mask-image={`url("${themeIcon}")`}
    ></span>
  </button>
{/snippet}

<header
  class="header"
  class:is-home={isHome}
  data-keyboard-open={isKeyboardOpen ? "" : undefined}
>
  <a class="wordmark" href="/"> nyatinte.com </a>
  <div class="nav-social nav-social-mobile">
    {@render socialLinks()}
    {@render themeToggle()}
  </div>
  <nav
    aria-hidden={isKeyboardOpen ? "true" : undefined}
    aria-label="メインナビゲーション"
    class="navigation"
    inert={isKeyboardOpen || undefined}
  >
    <div class="nav-bar">
      <a
        aria-current={isHome ? "page" : undefined}
        class="nav-item nav-home"
        class:current={isHome}
        href="/"
      >
        <span
          aria-hidden="true"
          class="icon"
          style:mask-image={`url("${house}")`}
        ></span>
        <span class="nav-label">ホーム</span>
      </a>
      <a
        aria-current={logAriaCurrent}
        class="nav-item nav-log"
        class:current={isLog}
        href="/log"
      >
        <span
          aria-hidden="true"
          class="icon"
          style:mask-image={`url("${notebook}")`}
        ></span>
        <span class="nav-label">ログ</span>
      </a>
      <a
        aria-current={worksAriaCurrent}
        class="nav-item nav-works"
        class:current={isWorks}
        href="/works"
      >
        <span
          aria-hidden="true"
          class="icon"
          style:mask-image={`url("${layoutGrid}")`}
        ></span>
        <span class="nav-label">作ったもの</span>
      </a>
      <a
        aria-current={favoritesAriaCurrent}
        class="nav-item nav-favorites"
        class:current={isFavorites}
        href="/favorites"
      >
        <span
          aria-hidden="true"
          class="icon"
          style:mask-image={`url("${heart}")`}
        ></span>
        <span class="nav-label">好きなもの</span>
      </a>
    </div>
    <span aria-hidden="true" class="nav-divider"></span>
    <div class="nav-social nav-social-desktop">
      {@render socialLinks()}
    </div>
    {@render themeToggle()}
  </nav>
</header>

<style>
  @layer components {
    @scope (.header) {
      :scope {
        position: absolute;
        inset: 0 0 auto;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 2rem clamp(2rem, 6vw, 6rem);
        view-transition-name: site-header;
      }
      .wordmark {
        display: inline-flex;
        align-items: center;
        min-block-size: 2.75rem;
        font-size: 1.125rem;
        font-weight: 700;
        color: inherit;
        letter-spacing: -0.04em;
        text-decoration: none;
      }
      .navigation {
        display: flex;
        gap: 0.5rem;
        align-items: center;
      }
      .nav-bar {
        display: contents;
      }
      .nav-social {
        display: flex;
        gap: 0.25rem;
        align-items: center;
      }
      .nav-social-desktop {
        display: none;
      }
      .nav-item,
      .nav-theme,
      .social-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-inline-size: 2.75rem;
        min-block-size: 2.75rem;
        font-family: inherit;
        color: inherit;
        text-decoration: none;
        white-space: nowrap;
        cursor: pointer;
        background: transparent;
        border: 0;
        border-radius: 999px;
      }
      .nav-item {
        gap: 0.375rem;
        block-size: 2.75rem;
        padding-inline: 0.875rem;
        font-size: 0.9rem;
        font-weight: 500;
        line-height: 1;
      }
      .nav-theme,
      .social-link {
        inline-size: 2.75rem;
        block-size: 2.75rem;
      }
      a:focus-visible,
      button:focus-visible {
        outline: 2px solid currentcolor;
        outline-offset: 4px;
      }
      .nav-item:hover,
      .nav-theme:hover,
      .social-link:hover,
      .nav-item.current {
        background: var(--home-nav-background);
      }
      .nav-label {
        white-space: nowrap;
      }
      .icon {
        flex: none;
        inline-size: 1.25rem;
        block-size: 1.25rem;
        background: currentcolor;
        mask-repeat: no-repeat;
        mask-position: center;
        mask-size: contain;
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        font-family: sans-serif;
        white-space: nowrap;
        clip-path: inset(50%);
      }
      @media (width > 700px) {
        .nav-social-mobile {
          display: none;
        }
        .nav-social-desktop {
          display: flex;
        }
        .nav-divider {
          inline-size: 1px;
          block-size: 1.5rem;
          margin-inline: 0.25rem;
          background: var(--home-nav-border);
        }
      }
      @media (700px < width <= 880px) {
        .nav-item {
          padding-inline: 0;
        }
        .nav-label {
          position: absolute;
          inline-size: 1px;
          block-size: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }
      }
      @media (height <= 420px) and (width >= 500px) {
        :scope {
          flex-wrap: wrap;
          gap: 0.5rem;
          padding-block: 0.75rem;
        }
        :scope:not(.is-home) {
          position: relative;
        }
        .navigation {
          flex-wrap: wrap;
          justify-content: flex-end;
        }
      }
      @media (width <= 700px) {
        :scope {
          padding: 1.5rem;
        }
        .nav-divider {
          display: none;
        }
        .navigation {
          position: fixed;
          inset-block-end: max(1rem, env(safe-area-inset-bottom));
          inset-inline-start: 50%;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.125rem;
          inline-size: min(22.5rem, calc(100vw - 1.5rem));
          padding: 0.375rem;
          background: var(--home-nav-background);
          border: 1px solid var(--home-nav-border);
          border-radius: 1.75rem;
          transform: translateX(-50%);
        }
        .nav-item {
          display: flex;
          flex-direction: column;
          gap: 0.1875rem;
          block-size: auto;
          padding: 0.375rem 0.125rem;
          font-size: 0.75rem;
          line-height: 1.2;
          border-radius: 1.25rem;
        }
        .nav-item.current {
          background: var(--home-nav-current);
        }
        .navigation > .nav-theme {
          display: none;
        }
        :scope[data-keyboard-open] .navigation {
          visibility: hidden;
          pointer-events: none;
        }
        @media (height <= 420px) and (width >= 500px) {
          :scope {
            padding-block: 0.75rem;
          }
          .wordmark {
            order: 1;
          }
          .navigation {
            position: static;
            order: 2;
            display: flex;
            gap: 0.25rem;
            inline-size: auto;
            padding: 0;
            background: transparent;
            border: 0;
            border-radius: 0;
            transform: none;
          }
          .nav-item {
            flex-direction: row;
            block-size: 2.75rem;
            padding-inline: 0;
          }
          .nav-label {
            position: absolute;
            inline-size: 1px;
            block-size: 1px;
            overflow: hidden;
            clip-path: inset(50%);
          }
          .nav-social-mobile {
            order: 3;
          }
        }
      }
      @media (width <= 380px) {
        .nav-item {
          font-size: 0.6875rem;
        }
      }
      @media (width <= 340px) {
        .nav-item {
          font-size: 0.625rem;
        }
      }
      @media (forced-colors: active) {
        .icon,
        .nav-divider {
          forced-color-adjust: none;
          background: CanvasText;
        }
        .nav-item.current {
          border: 1px solid CanvasText;
        }
      }
    }
  }
</style>
