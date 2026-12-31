<script lang="ts">
  import "../lib/styles/theme-transition.css";
  import "../lib/styles/home-tokens.css";
  import "../lib/styles/share-action.css";
  import "../lib/styles/works-transition.css";
  import { onMount } from "svelte";
  import { SvelteGrab } from "svelte-grab";
  import { onNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import BackToTop from "../lib/components/back-to-top.svelte";
  import HomeNavigation from "../lib/components/home-navigation.svelte";
  import SiteFooter from "../lib/components/site-footer.svelte";
  import SvelteGrabTouchToggle from "../lib/components/svelte-grab-touch-toggle.svelte";
  import {
    clearOrbTransitionSlug,
    setOrbTransitionSlug,
  } from "../lib/favorites/orb-transition.svelte";
  import { favoriteTransitionSlug } from "../lib/favorites/view-transition";
  import {
    type HomeTheme,
    homeThemeMessage,
    nextHomeTheme,
    persistHomeTheme,
    readAppliedHomeTheme,
  } from "../lib/home-theme";
  import { HOME_THEME_COLOR } from "../lib/home-theme-color";
  import {
    beginHomeTransition,
    homeTransitionDirection,
    isLatestHomeTransition,
    waitForHomeEnterAnimations,
  } from "../lib/home-transition";
  import { logRssUrl, logTitle } from "../lib/log/constants";
  import { shouldStartArticleTransition } from "../lib/log/view-transition";
  import { worksTransitionSlug } from "../lib/works/view-transition";
  import {
    clearWorksTransitionSlug,
    setWorksTransitionSlug,
  } from "../lib/works/works-transition.svelte";

  let { children } = $props();
  let theme = $state<HomeTheme | null>(null);
  let systemTheme = $state<HomeTheme | null>(null);
  const effectiveTheme = $derived(theme ?? systemTheme);
  const isDeckPage = $derived(page.route.id === "/slides/[id]");
  const hasMobileArticleToc = $derived(
    page.route.id === "/log/[slug]" &&
      Array.isArray(page.data.headings) &&
      page.data.headings.length > 0,
  );
  let themeMessage = $state("");
  let orbitTurn = $state<number | null>(null);

  onMount(() => {
    theme = readAppliedHomeTheme();
    const colorScheme = matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = () => {
      systemTheme = colorScheme.matches ? "dark" : "light";
    };
    updateSystemTheme();
    colorScheme.addEventListener("change", updateSystemTheme);
    return () => colorScheme.removeEventListener("change", updateSystemTheme);
  });

  function toggleTheme() {
    theme = nextHomeTheme(theme);
    orbitTurn = (orbitTurn ?? (theme === "light" ? 180 : 0)) + 180;
    themeMessage = homeThemeMessage(theme);
    persistHomeTheme(theme);
  }

  let activeViewTransition: ViewTransition | null = null;

  onNavigate((navigation) => {
    if (!navigation.to) {
      return;
    }
    const from = navigation.from?.url.pathname ?? "";
    const to = navigation.to.url.pathname;
    const direction = homeTransitionDirection(from, to);
    const favoriteSlug = favoriteTransitionSlug(from, to);
    const worksSlug = worksTransitionSlug(from, to);
    const hasTransition =
      direction !== null ||
      shouldStartArticleTransition(from, to) ||
      favoriteSlug !== null ||
      worksSlug !== null;
    if (
      !hasTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    if (direction === "in") {
      activeViewTransition?.skipTransition();
      const homeToken = beginHomeTransition();
      document.documentElement.dataset.homeTransition = "in";
      void navigation.complete
        .then(async () => {
          await waitForHomeEnterAnimations(document.documentElement);
        })
        .catch(() => {})
        .finally(() => {
          if (isLatestHomeTransition(homeToken)) {
            delete document.documentElement.dataset.homeTransition;
          }
        });
      return;
    }

    if (typeof document.startViewTransition !== "function") {
      return;
    }

    return new Promise<void>((resolve) => {
      const homeToken = direction ? beginHomeTransition() : null;
      if (direction) {
        document.documentElement.dataset.homeTransition = direction;
      } else {
        delete document.documentElement.dataset.homeTransition;
      }
      const favoriteToken = favoriteSlug
        ? setOrbTransitionSlug(favoriteSlug)
        : null;
      if (worksSlug) {
        document.documentElement.dataset.worksTransition = "";
      }
      const worksToken = worksSlug ? setWorksTransitionSlug(worksSlug) : null;
      const transition = document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
      activeViewTransition = transition;
      transition.finished.finally(() => {
        if (activeViewTransition === transition) {
          activeViewTransition = null;
        }
        if (homeToken !== null && isLatestHomeTransition(homeToken)) {
          delete document.documentElement.dataset.homeTransition;
        }
        if (favoriteToken !== null) {
          clearOrbTransitionSlug(favoriteToken);
        }
        if (worksToken !== null && clearWorksTransitionSlug(worksToken)) {
          delete document.documentElement.dataset.worksTransition;
        }
      });
    });
  });
</script>

<svelte:head>
  <meta content="light dark" name="color-scheme" />
  {#if theme === null}
    <meta
      content={HOME_THEME_COLOR.light}
      media="(prefers-color-scheme: light)"
      name="theme-color"
    />
    <meta
      content={HOME_THEME_COLOR.dark}
      media="(prefers-color-scheme: dark)"
      name="theme-color"
    />
  {:else}
    <meta content={HOME_THEME_COLOR[theme]} name="theme-color" />
  {/if}
  {#if !page.error}
    <link
      href={logRssUrl}
      rel="alternate"
      title={logTitle}
      type="application/rss+xml"
    />
  {/if}
</svelte:head>

{#if isDeckPage}
  {@render children()}
{:else}
  <div
    class="site"
    style:--orbit-turn={orbitTurn === null ? undefined : `${orbitTurn}deg`}
  >
    {#if page.status < 400}
      <HomeNavigation theme={effectiveTheme} {toggleTheme} />
      <span aria-live="polite" class="theme-announcement">{themeMessage}</span>
      <BackToTop hideOnMobile={hasMobileArticleToc} />
    {/if}
    {@render children()}
    {#if page.status < 400 && page.route.id !== "/"}
      <SiteFooter />
    {/if}
    {#if __SVELTE_GRAB_ENABLED__}
      <SvelteGrab />
      <SvelteGrabTouchToggle />
    {/if}
  </div>
{/if}

<style>
  @font-face {
    font-family: "M PLUS 1p";
    src: url("../lib/assets/fonts/mplus1p-regular.woff2") format("woff2");
    font-style: normal;
    font-weight: 400 500;
    font-display: swap;
    unicode-range: U+0100-10FFFF;
  }
  @font-face {
    font-family: "M PLUS 1p";
    src: url("../lib/assets/fonts/mplus1p-bold.woff2") format("woff2");
    font-style: normal;
    font-weight: 600 900;
    font-display: swap;
    unicode-range: U+0100-10FFFF;
  }
  @font-face {
    font-family: "M PLUS 1p";
    src: url("../lib/assets/fonts/mplus1p-regular-latin.woff2") format("woff2");
    font-style: normal;
    font-weight: 400 500;
    font-display: optional;
    unicode-range: U+0000-00FF;
  }
  @font-face {
    font-family: "M PLUS 1p";
    src: url("../lib/assets/fonts/mplus1p-bold-latin.woff2") format("woff2");
    font-style: normal;
    font-weight: 600 900;
    font-display: optional;
    unicode-range: U+0000-00FF;
  }
  @font-face {
    font-family: "M PLUS 1p Fallback";
    src:
      local("Hiragino Kaku Gothic ProN W3"), local("Hiragino Sans W3"),
      local("Hiragino Kaku Gothic ProN"), local("Hiragino Sans"),
      local("Yu Gothic"), local("Meiryo"), local("Noto Sans CJK JP"),
      local("Noto Sans JP");
    font-weight: 400 500;
    ascent-override: 107.5%;
    descent-override: 32%;
    line-gap-override: 9%;
  }
  @font-face {
    font-family: "M PLUS 1p Fallback";
    src:
      local("Hiragino Kaku Gothic ProN W6"), local("Hiragino Sans W6"),
      local("Yu Gothic Bold"), local("Meiryo Bold"),
      local("Noto Sans CJK JP Bold"), local("Noto Sans JP Bold");
    font-weight: 600 900;
    ascent-override: 107.5%;
    descent-override: 32%;
    line-gap-override: 9%;
  }
  .site {
    position: relative;
    color: var(--home-foreground);
    color-scheme: var(--home-scheme, light dark);
  }
  .theme-announcement {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    white-space: nowrap;
    clip-path: inset(50%);
  }

  :global(:root::view-transition) {
    background-color: var(--home-background);
  }

  :global(:root[data-home-transition="out"]) {
    view-transition-name: none;
  }

  :global(:root[data-home-transition="out"] .header) {
    view-transition-name: none;
  }

  :global(:root[data-home-transition="out"]::view-transition) {
    background-color: transparent;
    pointer-events: none;
  }

  :global(:root::view-transition-group(*)) {
    animation-duration: 240ms;
  }

  @media (prefers-reduced-motion: reduce) {
    :global(:root::view-transition-old(*)),
    :global(:root::view-transition-new(*)) {
      animation: none;
    }
  }

  :global(:root[data-home-transition="out"]::view-transition-group(*)) {
    animation-duration: 670ms;
  }

  :global(:root::view-transition-group(site-header)) {
    z-index: 10;
  }

  :global(:root[data-home-transition="out"]::view-transition-old(scene-back)),
  :global(:root[data-home-transition="out"]::view-transition-old(scene-middle)),
  :global(:root[data-home-transition="out"]::view-transition-old(scene-front)) {
    animation: scene-out 600ms both cubic-bezier(0.4, 0, 1, 1);
  }
  :global(
    :root[data-home-transition="out"]::view-transition-old(scene-middle)
  ) {
    animation-delay: 35ms;
  }
  :global(:root[data-home-transition="out"]::view-transition-old(scene-front)) {
    animation-delay: 70ms;
  }
  :global(:root[data-home-transition="out"]::view-transition-old(home-title)),
  :global(:root[data-home-transition="out"]::view-transition-old(cloud-left)) {
    --travel-x: -100vw;
  }
  :global(:root[data-home-transition="out"]::view-transition-old(cloud-right)) {
    --travel-x: 100vw;
  }
  :global(:root[data-home-transition="out"]::view-transition-old(scene-aurora)),
  :global(:root[data-home-transition="out"]::view-transition-old(scene-sky)) {
    --travel-y: -100vh;
  }
  :global(:root[data-home-transition="out"]::view-transition-old(scene-sky)) {
    clip-path: inset(0 0 45% 0);
  }
  :global(:root[data-home-transition="out"]::view-transition-old(home-title)),
  :global(:root[data-home-transition="out"]::view-transition-old(cloud-left)),
  :global(:root[data-home-transition="out"]::view-transition-old(cloud-right)),
  :global(:root[data-home-transition="out"]::view-transition-old(scene-aurora)),
  :global(:root[data-home-transition="out"]::view-transition-old(scene-sky)) {
    animation: detail-out 600ms both cubic-bezier(0.4, 0, 1, 1);
  }

  :global(:root[data-home-transition="in"] .scene-back),
  :global(:root[data-home-transition="in"] .scene-middle),
  :global(:root[data-home-transition="in"] .scene-front) {
    animation: scene-in 600ms both cubic-bezier(0, 0, 0.2, 1);
  }
  :global(:root[data-home-transition="in"] .scene-middle) {
    animation-delay: 35ms;
  }
  :global(:root[data-home-transition="in"] .scene-front) {
    animation-delay: 70ms;
  }
  :global(:root[data-home-transition="in"] .home h1),
  :global(:root[data-home-transition="in"] .cloud-left) {
    --travel-x: -100vw;
  }
  :global(:root[data-home-transition="in"] .cloud-right) {
    --travel-x: 100vw;
  }
  :global(:root[data-home-transition="in"] .aurora),
  :global(:root[data-home-transition="in"] .sky) {
    --travel-y: -100vh;
  }
  :global(:root[data-home-transition="in"] .sky) {
    clip-path: inset(0 0 45% 0);
  }
  :global(:root[data-home-transition="in"] .home h1),
  :global(:root[data-home-transition="in"] .cloud-left),
  :global(:root[data-home-transition="in"] .cloud-right),
  :global(:root[data-home-transition="in"] .aurora),
  :global(:root[data-home-transition="in"] .sky) {
    animation: detail-in 600ms both cubic-bezier(0, 0, 0.2, 1);
  }

  @keyframes detail-out {
    to {
      transform: translate(var(--travel-x, 0), var(--travel-y, 0));
    }
  }
  @keyframes detail-in {
    from {
      transform: translate(var(--travel-x, 0), var(--travel-y, 0));
    }
  }
  @keyframes scene-out {
    to {
      transform: translateY(100vh);
    }
  }
  @keyframes scene-in {
    from {
      transform: translateY(100vh);
    }
  }

  @layer base {
    :global(*) {
      box-sizing: border-box;
    }
    :global(html) {
      font-family:
        "M PLUS 1p", "M PLUS 1p Fallback", "Hiragino Kaku Gothic ProN",
        "Yu Gothic", sans-serif;
      -webkit-font-smoothing: antialiased;
      font-synthesis: none;
      color-scheme: light;
      text-rendering: optimizelegibility;
    }
    :global(body) {
      margin: 0;
      color: oklch(32% 0.025 150deg);
      background: oklch(98% 0.006 100deg);
    }
  }
</style>
