<script lang="ts">
  import "../lib/styles/theme-transition.css";
  import "../lib/styles/home-tokens.css";
  import "../lib/styles/share-action.css";
  import "../lib/styles/works-transition.css";
  import { onMount } from "svelte";
  import { SvelteGrab } from "svelte-grab";
  import { beforeNavigate, onNavigate } from "$app/navigation";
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
    clearThemeTransition,
    homeThemeMessage,
    nextHomeTheme,
    persistHomeTheme,
    readAppliedHomeTheme,
    startThemeTransition,
  } from "../lib/home-theme";
  import { HOME_THEME_COLOR } from "../lib/home-theme-color";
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
    return () => {
      colorScheme.removeEventListener("change", updateSystemTheme);
      clearThemeTransition();
    };
  });

  function toggleTheme() {
    const next = nextHomeTheme(theme);
    startThemeTransition();
    theme = next;
    orbitTurn = (orbitTurn ?? (next === "light" ? 180 : 0)) + 180;
    themeMessage = homeThemeMessage(next);
    persistHomeTheme(next);
  }

  let activeViewTransition: ViewTransition | null = null;
  let replayingBlockedClick = false;

  function anchorAtPoint(x: number, y: number) {
    let closest: HTMLAnchorElement | null = null;
    let closestArea = Infinity;
    for (const anchor of document.querySelectorAll<HTMLAnchorElement>(
      "a[href]",
    )) {
      const rect = anchor.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
        continue;
      }
      const area = rect.width * rect.height;
      if (area < closestArea) {
        closest = anchor;
        closestArea = area;
      }
    }
    return closest;
  }

  // View Transition 中はブラウザがクリックのヒットテストを HTML に丸めるため、座標からリンクを拾って遷移する。
  function handleBlockedClick(event: MouseEvent) {
    if (replayingBlockedClick || !activeViewTransition) {
      return;
    }
    const target = event.target as {
      closest?: (selector: string) => Element | null;
    } | null;
    const link =
      typeof target?.closest === "function" ? target.closest("a[href]") : null;
    const anchor = link?.matches("a[href]")
      ? (link as HTMLAnchorElement)
      : anchorAtPoint(event.clientX, event.clientY);
    if (!anchor) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    activeViewTransition.skipTransition();
    replayingBlockedClick = true;
    try {
      anchor.click();
    } finally {
      replayingBlockedClick = false;
    }
  }

  onMount(() => {
    window.addEventListener("click", handleBlockedClick, true);
    return () => {
      window.removeEventListener("click", handleBlockedClick, true);
    };
  });

  beforeNavigate((navigation) => {
    if (
      navigation.willUnload ||
      navigation.to?.url.pathname !== "/pogo" ||
      navigation.from?.url.pathname === "/pogo"
    ) {
      return;
    }
    navigation.cancel();
    location.assign(navigation.to.url.href);
  });

  onNavigate((navigation) => {
    if (!navigation.to) {
      return;
    }
    clearThemeTransition();
    const from = navigation.from?.url.pathname ?? "";
    const to = navigation.to.url.pathname;
    const favoriteSlug = favoriteTransitionSlug(from, to);
    const worksSlug = worksTransitionSlug(from, to);
    const leavesHome = from === "/" && to !== "/";
    const usesViewTransition =
      leavesHome ||
      shouldStartArticleTransition(from, to) ||
      favoriteSlug !== null ||
      worksSlug !== null;

    if (!usesViewTransition) {
      activeViewTransition?.skipTransition();
      return;
    }

    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof document.startViewTransition !== "function"
    ) {
      return;
    }

    return new Promise<void>((resolve) => {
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
      transition.ready.catch(() => undefined);
      transition.finished
        .catch(() => undefined)
        .finally(() => {
          if (activeViewTransition === transition) {
            activeViewTransition = null;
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
    src: url("../lib/assets/fonts/mplus1p-regular-subset.woff2") format("woff2");
    font-style: normal;
    font-weight: 400 500;
    font-display: swap;
    unicode-range: U+0100-10FFFF;
  }
  @font-face {
    font-family: "M PLUS 1p";
    src: url("../lib/assets/fonts/mplus1p-bold-subset.woff2") format("woff2");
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

  :global(:root::view-transition-group(*)) {
    animation-duration: 240ms;
  }

  @media (prefers-reduced-motion: reduce) {
    :global(:root::view-transition-old(*)),
    :global(:root::view-transition-new(*)) {
      animation: none;
    }
  }

  :global(:root::view-transition-group(site-header)) {
    z-index: 10;
  }
  @keyframes home-exit-down {
    to {
      transform: translateY(100vh);
    }
  }
  @keyframes home-exit-left {
    to {
      transform: translateX(-100vw);
    }
  }
  @keyframes home-exit-right {
    to {
      transform: translateX(100vw);
    }
  }
  @keyframes home-exit-up {
    to {
      transform: translateY(-100vh);
    }
  }
  :global(:root::view-transition-old(home-scene-back)),
  :global(:root::view-transition-old(home-scene-middle)),
  :global(:root::view-transition-old(home-scene-front)) {
    animation: home-exit-down 600ms both cubic-bezier(0.4, 0, 1, 1);
  }
  :global(:root::view-transition-old(home-title)),
  :global(:root::view-transition-old(home-cloud-left)) {
    animation: home-exit-left 600ms both cubic-bezier(0.4, 0, 1, 1);
  }
  :global(:root::view-transition-old(home-cloud-right)) {
    animation: home-exit-right 600ms both cubic-bezier(0.4, 0, 1, 1);
  }
  :global(:root::view-transition-old(home-aurora)),
  :global(:root::view-transition-old(home-sky)) {
    animation: home-exit-up 600ms both cubic-bezier(0.4, 0, 1, 1);
  }
  :global(:root::view-transition-old(home-sky)) {
    clip-path: inset(0 0 45% 0);
  }
  :global(:root::view-transition-old(home-scene-middle)) {
    animation-delay: 35ms;
  }
  :global(:root::view-transition-old(home-scene-front)) {
    animation-delay: 70ms;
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
