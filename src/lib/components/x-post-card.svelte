<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Snippet } from "svelte";
  import { readAppliedHomeTheme, resolveHomeTheme } from "../home-theme";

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

  let theme = $state<"light" | "dark" | null>(null);
  let wrapper = $state<HTMLDivElement>();
  let minBlockSize = $state<string>();
  let eventsBound = false;

  function readTwitterWidgets() {
    return (window as Window & { twttr?: TwitterWidgets }).twttr;
  }

  // X の埋め込みは light と dark しか受け付けないので、夕方は dark にする。
  function readTheme(): "light" | "dark" {
    return resolveHomeTheme(readAppliedHomeTheme()) === "light"
      ? "light"
      : "dark";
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
    if (document.querySelector(`script[src="${widgetsUrl}"]`)) {
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = widgetsUrl;
    script.addEventListener("load", () => {
      const loaded = readTwitterWidgets();
      if (loaded) {
        bindEvents(loaded);
      }
    });
    script.addEventListener("error", () => {
      minBlockSize = "auto";
    });
    document.head.insertAdjacentElement("beforeend", script);
  }

  onMount(() => {
    theme = readTheme();
    const observer = new MutationObserver(() => {
      const next = readTheme();
      if (next === theme) {
        return;
      }
      if (wrapper) {
        minBlockSize = `${wrapper.offsetHeight}px`;
      }
      theme = next;
      void tick().then(() => loadWidgets(wrapper));
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-home-theme"],
      attributes: true,
    });
    void tick().then(() => loadWidgets(wrapper));
    return () => observer.disconnect();
  });
</script>

<div bind:this={wrapper} class="x-post" style:min-block-size={minBlockSize}>
  {#key theme}
    <div>
      <blockquote class="twitter-tweet" data-theme={theme ?? undefined}>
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
  }

  .x-post :global(.twitter-tweet) {
    max-inline-size: 100%;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }

  @media (width >= 700px) {
    .x-post {
      min-block-size: 625px;
    }
  }

  :global(iframe[id^="twitter-widget"]) {
    border-radius: 12px;
  }
</style>
