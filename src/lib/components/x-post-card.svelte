<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Snippet } from "svelte";
  import { type HomeTheme, readAppliedHomeTheme } from "../home-theme";

  let { href, children }: { href: string; children?: Snippet } = $props();

  const widgetsUrl = "https://platform.twitter.com/widgets.js";

  type TwitterWidgets = {
    events?: {
      bind: (
        event: "rendered",
        callback: (event: { target: HTMLElement }) => void,
      ) => void;
    };
    widgets?: { load: (element: HTMLElement) => Promise<void> };
  };

  let theme = $state<HomeTheme | null>(null);
  let wrapper = $state<HTMLDivElement>();
  let minBlockSize = $state<string>();
  let visible = $state(false);
  let eventsBound = false;

  function readTwitterWidgets() {
    return (window as Window & { twttr?: TwitterWidgets }).twttr;
  }

  function readTheme(): HomeTheme {
    return (
      readAppliedHomeTheme() ??
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    );
  }

  function bindEvents(twttr: TwitterWidgets) {
    if (eventsBound) {
      return;
    }
    eventsBound = true;
    twttr.events?.bind("rendered", (event) => {
      if (wrapper?.contains(event.target)) {
        minBlockSize = "auto";
      }
    });
  }

  function loadWidgets(wrapper: HTMLElement | undefined) {
    if (!wrapper) {
      return;
    }
    const twttr = readTwitterWidgets();
    if (twttr?.widgets) {
      bindEvents(twttr);
      void twttr.widgets.load(wrapper);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${widgetsUrl}"]`,
    );
    if (existing?.dataset.state === "error") {
      minBlockSize = "auto";
      return;
    }
    const script = existing ?? document.createElement("script");
    if (!existing) {
      script.async = true;
      script.src = widgetsUrl;
      document.head.insertAdjacentElement("beforeend", script);
    }
    script.addEventListener("load", () => {
      const loaded = readTwitterWidgets();
      if (loaded?.widgets) {
        bindEvents(loaded);
      } else {
        minBlockSize = "auto";
      }
    });
    script.addEventListener("error", () => {
      script.dataset.state = "error";
      minBlockSize = "auto";
    });
  }

  onMount(() => {
    theme = readTheme();
    const observer = new MutationObserver(() => {
      const next = readTheme();
      if (next === theme) {
        return;
      }
      if (wrapper && visible) {
        minBlockSize = `${wrapper.offsetHeight}px`;
      }
      theme = next;
      if (visible) {
        void tick().then(() => loadWidgets(wrapper));
      }
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-home-theme"],
      attributes: true,
    });
    const intersection = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        visible = true;
        intersection.disconnect();
        void tick().then(() => loadWidgets(wrapper));
      },
      { rootMargin: "400px 0px" },
    );
    if (wrapper) {
      intersection.observe(wrapper);
    }
    return () => {
      observer.disconnect();
      intersection.disconnect();
    };
  });
</script>

<div bind:this={wrapper} class="x-post" style:min-block-size={minBlockSize}>
  {#key theme}
    <div>
      <blockquote class:twitter-tweet={visible} data-theme={theme ?? undefined}>
        {@render children?.()}
        <a {href}>{href}</a>
      </blockquote>
    </div>
  {/key}
</div>

<style>
  .x-post {
    min-block-size: 453px;
    min-inline-size: 0;
    content-visibility: auto;
    contain-intrinsic-size: auto 453px;
  }

  .x-post :global(blockquote) {
    margin: 0;
    max-inline-size: 100%;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }

  @media (width >= 700px) {
    .x-post {
      min-block-size: 625px;
      contain-intrinsic-size: auto 625px;
    }
  }

  :global(iframe[id^="twitter-widget"]) {
    border-radius: 12px;
  }
</style>
