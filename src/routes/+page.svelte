<script lang="ts">
  import latinBold from "../lib/assets/fonts/mplus1p-bold-latin.woff2";
  import latinRegular from "../lib/assets/fonts/mplus1p-regular-latin.woff2";
  import IcebergScene from "../lib/components/iceberg-scene.svelte";
  import JsonLd from "../lib/components/json-ld.svelte";
  import PageMeta from "../lib/components/page-meta.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const HOME_TITLE = "nyatinte";
  const HOME_TRANSITION_DURATION = 670;

  function prefersReducedMotion(): boolean {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function homeIntro(node: HTMLElement) {
    document.title = HOME_TITLE;
    if (prefersReducedMotion()) {
      delete node.dataset.transition;
      return { duration: 0 };
    }
    node.dataset.transition = "in";
    return { duration: HOME_TRANSITION_DURATION };
  }

  // Svelte は中断した out: の戻り値を次の退場でも再利用する。関数を返すと毎回評価される。
  function homeOutro(node: HTMLElement) {
    return () => {
      if (prefersReducedMotion()) {
        return { duration: 0 };
      }
      node.dataset.transition = "out";
      return { duration: HOME_TRANSITION_DURATION };
    };
  }

  function endHomeIntro(event: Event) {
    const home = event.currentTarget as HTMLElement;
    if (home.dataset.transition === "in") {
      delete home.dataset.transition;
    }
  }
</script>

<JsonLd graphs={data.jsonLd} />
<PageMeta
  canonicalUrl={data.canonicalUrl}
  description={data.siteDescription}
  image={data.image}
  ogTitle="nyatinte.com"
  title={HOME_TITLE}
/>

<svelte:head>
  <link
    as="image"
    fetchpriority="high"
    href="/images/adult-penguin.png"
    rel="preload"
  />
  <link as="image" href="/images/chick-penguin.png" rel="preload" />
  <link
    as="font"
    crossorigin="anonymous"
    href={latinRegular}
    rel="preload"
    type="font/woff2"
  />
  <link
    as="font"
    crossorigin="anonymous"
    href={latinBold}
    rel="preload"
    type="font/woff2"
  />
</svelte:head>

<main class="home" in:homeIntro out:homeOutro onintroend={endHomeIntro}>
  <IcebergScene />
  <h1>
    Hello<span class="dot">.</span><span class="intro">I'm nyatinte</span>
  </h1>
</main>

<style>
  @layer components {
    :global(html:has(.home:not([data-transition="out"]))) {
      background: var(--home-background);
    }
    :global(.home) {
      --aurora-opacity: var(--home-initial-aurora-opacity, 0);
      position: relative;
      min-block-size: max(100svh, 32rem);
      overflow: hidden;
      background: var(--home-background);
      isolation: isolate;
    }
    :global(.home[data-transition="out"]) {
      position: fixed;
      inset: 0;
      z-index: 1;
      background: transparent;
      pointer-events: none;
    }
    :global(.home[data-transition="out"] .stage) {
      background: transparent;
    }
    :global(.home[data-transition]) {
      transition: none;
    }
    :global(.home[data-transition] .stage) {
      transition: none;
    }
    :global(.home[data-transition] h1),
    :global(.home[data-transition] .cloud-left) {
      --travel-x: -100vw;
    }
    :global(.home[data-transition] .cloud-right) {
      --travel-x: 100vw;
    }
    :global(.home[data-transition] .aurora),
    :global(.home[data-transition] .sky) {
      --travel-y: -100vh;
    }
    :global(.home[data-transition] .sky) {
      clip-path: inset(0 0 45% 0);
    }
    @scope (.home) {
      h1 {
        position: absolute;
        inset-block-start: 30%;
        inset-inline-start: clamp(2rem, 8vw, 8rem);
        margin: 0;
        font-size: clamp(4rem, 3rem + 6vw, 9rem);
        font-weight: 400;
        line-height: 1;
        letter-spacing: -0.06em;
      }
      h1 .dot {
        color: var(--home-accent);
      }
      h1 .intro {
        display: block;
        margin-block-start: 0.4em;
        font-size: clamp(1.5rem, 1rem + 2vw, 3rem);
        letter-spacing: -0.03em;
      }
      @media (width <= 700px) {
        h1 {
          inset-block-start: 22%;
          inset-inline-start: 1.5rem;
          font-size: clamp(4rem, 2rem + 10vw, 6rem);
        }
      }
    }

    :global(.home[data-transition="in"] .scene-back),
    :global(.home[data-transition="in"] .scene-middle),
    :global(.home[data-transition="in"] .scene-front) {
      animation: scene-in 600ms both cubic-bezier(0, 0, 0.2, 1);
    }
    :global(.home[data-transition="in"] h1),
    :global(.home[data-transition="in"] .cloud-left),
    :global(.home[data-transition="in"] .cloud-right),
    :global(.home[data-transition="in"] .aurora),
    :global(.home[data-transition="in"] .sky) {
      animation: detail-in 600ms both cubic-bezier(0, 0, 0.2, 1);
    }

    :global(.home[data-transition="out"] .scene-back),
    :global(.home[data-transition="out"] .scene-middle),
    :global(.home[data-transition="out"] .scene-front) {
      animation: scene-out 600ms both cubic-bezier(0.4, 0, 1, 1);
    }
    :global(.home[data-transition="out"] h1),
    :global(.home[data-transition="out"] .cloud-left),
    :global(.home[data-transition="out"] .cloud-right),
    :global(.home[data-transition="out"] .aurora),
    :global(.home[data-transition="out"] .sky) {
      animation: detail-out 600ms both cubic-bezier(0.4, 0, 1, 1);
    }

    :global(.home[data-transition] .scene-middle) {
      animation-delay: 35ms;
    }
    :global(.home[data-transition] .scene-front) {
      animation-delay: 70ms;
    }

    @keyframes scene-in {
      from {
        transform: translateY(100vh);
      }
    }
    @keyframes scene-out {
      to {
        transform: translateY(100vh);
      }
    }
    @keyframes detail-in {
      from {
        transform: translate(var(--travel-x, 0), var(--travel-y, 0));
      }
    }
    @keyframes detail-out {
      to {
        transform: translate(var(--travel-x, 0), var(--travel-y, 0));
      }
    }
  }
</style>
