<script lang="ts">
  import pauseIcon from "@tabler/icons/outline/player-pause.svg?url";
  import playIcon from "@tabler/icons/outline/player-play.svg?url";
  import { onMount, type Component } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type {
    SearchResponse,
    SearchResult,
    SearchStatus,
  } from "../search/types";
  import LogArticleTitle from "./log-article-title.svelte";

  type AvatarExports = { squish: () => void };
  type AvatarComponent = Component<
    { paused: boolean; status: SearchStatus },
    AvatarExports
  >;

  const engineLabel = "zbsearch";
  const loadEngine = () =>
    import("../search/zb-client").then((module) => module.searchZbSearch);

  const query = $derived(page.url.searchParams.get("q") ?? "");
  let AvatarCanvas = $state.raw<AvatarComponent | null>(null);
  let avatarInstance = $state<AvatarExports>();
  const avatarReady = $derived(AvatarCanvas !== null);
  let paused = $state(false);
  let fallbackSquishing = $state(false);
  let fallbackSquishFrame = 0;
  let settledQuery = $state("");
  let status = $state<SearchStatus>("idle");
  let message = $state("");
  let results = $state<Array<SearchResult>>([]);
  let inputElement = $state<HTMLInputElement>();
  let enginePromise: Promise<
    (value: string) => Promise<SearchResponse>
  > | null = null;
  let requestSeq = 0;

  function engine() {
    enginePromise ??= loadEngine().catch((error: unknown) => {
      enginePromise = null;
      throw error;
    });
    return enginePromise;
  }

  function reset() {
    requestSeq += 1;
    results = [];
    settledQuery = "";
    status = "idle";
    message = "";
  }

  async function refresh(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      reset();
      return;
    }
    requestSeq += 1;
    const seq = requestSeq;
    status = "loading";
    message = "";
    try {
      const search = await engine();
      const response = await search(trimmed);
      if (seq !== requestSeq) {
        return;
      }
      const {
        results: nextResults,
        status: nextStatus,
        message: nextMessage,
      } = response;
      results = nextResults;
      status = nextStatus;
      message = nextMessage ?? "";
      settledQuery = trimmed;
    } catch {
      if (seq !== requestSeq) {
        return;
      }
      results = [];
      status = "error";
      message = "検索に失敗しました";
      settledQuery = trimmed;
    }
  }

  function updateQuery(value: string) {
    const next = new URL(page.url.href);
    if (value.trim()) {
      next.searchParams.set("q", value);
    } else {
      next.searchParams.delete("q");
    }
    // SvelteKit 3 の replaceState は page.shallow.url しか更新しないため、
    // page.url を正本に保つ goto でスクロールとフォーカスを維持したまま置き換える。
    goto(next, { replace: true, reset: false }).catch((error: unknown) => {
      if (
        error instanceof Error &&
        (error.message === "navigation aborted" ||
          error.message === "navigation cancelled")
      ) {
        return;
      }
      throw error;
    });
  }

  function onInput(event: Event) {
    updateQuery((event.currentTarget as HTMLInputElement).value);
  }

  function clear() {
    updateQuery("");
    inputElement?.focus();
  }

  onMount(() => {
    import("./log-search-penguin.svelte")
      .then((module) => {
        cancelAnimationFrame(fallbackSquishFrame);
        fallbackSquishing = false;
        AvatarCanvas = module.default;
      })
      .catch(() => undefined);

    return () => {
      cancelAnimationFrame(fallbackSquishFrame);
    };
  });

  function onAvatarPress() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    if (avatarReady) {
      avatarInstance?.squish();
      return;
    }
    cancelAnimationFrame(fallbackSquishFrame);
    if (!fallbackSquishing) {
      fallbackSquishing = true;
      return;
    }
    fallbackSquishing = false;
    fallbackSquishFrame = requestAnimationFrame(() => {
      fallbackSquishFrame = 0;
      fallbackSquishing = true;
    });
  }

  $effect(() => {
    refresh(query);
  });

  function onFocus() {
    engine().catch(() => undefined);
  }

  const statusText = $derived.by(() => {
    if (status === "loading") {
      return "検索中…";
    }
    if (status === "ready") {
      return `${results.length} 件見つかりました`;
    }
    if (status === "empty") {
      return "一致する記事はありません";
    }
    return message;
  });
</script>

<section
  aria-label="記事を検索"
  class="log-search"
  data-search-engine={engineLabel}
  data-search-query={settledQuery}
  data-search-status={status}
>
  <label class="log-search-label" for="log-search-input">記事を検索</label>
  <div class="log-search-controls">
    <button
      aria-label="ペンギンを押す"
      class="log-search-avatar"
      data-ready={avatarReady || undefined}
      onclick={onAvatarPress}
      type="button"
    >
      <img
        alt=""
        class="log-search-avatar-fallback"
        data-squishing={fallbackSquishing || undefined}
        height="56"
        onanimationend={() => {
          fallbackSquishing = false;
        }}
        src="/images/log-search-avatar.svg"
        width="56"
      />
      {#if AvatarCanvas}
        <span aria-hidden="true" class="log-search-avatar-canvas">
          <AvatarCanvas {paused} {status} bind:this={avatarInstance} />
        </span>
      {/if}
    </button>
    {#if avatarReady}
      <button
        aria-label={paused
          ? "ペンギンの動きを再開する"
          : "ペンギンの動きをとめる"}
        class="log-search-motion"
        onclick={() => {
          paused = !paused;
        }}
        type="button"
      >
        <span
          aria-hidden="true"
          class="log-search-motion-icon"
          style:mask-image={`url("${paused ? playIcon : pauseIcon}")`}
        ></span>
      </button>
    {/if}
    <div class="log-search-main">
      <div class="log-search-field">
        <input
          autocomplete="off"
          id="log-search-input"
          name="q"
          onfocus={onFocus}
          oninput={onInput}
          placeholder="記事を検索..."
          type="search"
          value={query}
          bind:this={inputElement}
        />
        {#if query !== ""}
          <button
            aria-label="検索語を消す"
            class="log-search-clear"
            onclick={clear}
            type="button"
          >
            ×
          </button>
        {/if}
      </div>
      <p aria-live="polite" class="log-search-status" role="status">
        {statusText}
      </p>
    </div>
  </div>
  {#if settledQuery !== "" && results.length > 0}
    <!-- Safari drops the list role when list-style is none. -->
    <ol class="log-search-results" data-search-results role="list">
      {#each results as item (item.slug)}
        <li data-search-result-slug={item.slug}>
          <LogArticleTitle href={item.url} title={item.title} />
          {#if item.excerptSegments.length > 0}
            <p class="log-search-excerpt">
              {#each item.excerptSegments as segment (segment)}
                {#if segment.mark}
                  <mark>{segment.text}</mark>
                {:else}
                  {segment.text}
                {/if}
              {/each}
            </p>
          {/if}
        </li>
      {/each}
    </ol>
  {:else if status === "empty"}
    <p class="log-search-empty"><a href="/log">すべての記事を見る</a></p>
  {/if}
</section>

<style>
  .log-search {
    margin: 0 0 2rem;
  }

  .log-search-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    white-space: nowrap;
    clip-path: inset(50%);
  }

  .log-search-controls {
    position: relative;
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
  }

  .log-search-main {
    flex: 1;
    min-inline-size: 0;
  }

  .log-search-avatar {
    position: relative;
    display: block;
    flex: none;
    inline-size: 3.5rem;
    block-size: 3.5rem;
    padding: 0;
    color: inherit;
    cursor: pointer;
    touch-action: manipulation;
    background: none;
    border: 0;
    border-radius: 999px;
  }

  .log-search-avatar:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 2px;
  }

  .log-search-avatar-fallback,
  .log-search-avatar-canvas {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
  }

  .log-search-avatar-fallback {
    background: radial-gradient(
      circle closest-side at 50% 62.9167%,
      light-dark(transparent, #5c6876) 0 87.8652%,
      transparent 87.8652%
    );
    transform-origin: 50% 78%;
  }

  @media (prefers-reduced-motion: no-preference) {
    .log-search-avatar-fallback[data-squishing] {
      animation: log-search-avatar-squish 560ms ease-in-out;
    }
  }

  .log-search-avatar[data-ready] .log-search-avatar-fallback {
    display: none;
  }

  .log-search-motion {
    position: absolute;
    inset-block-start: 3.5rem;
    inset-inline-start: 0;
    display: grid;
    place-items: center;
    inline-size: 3.5rem;
    block-size: 1.5rem;
    padding: 0;
    color: inherit;
    cursor: pointer;
    background: none;
    border: 0;
    border-radius: 999px;
  }

  .log-search-motion-icon {
    inline-size: 1.25rem;
    block-size: 1.25rem;
    background: currentcolor;
    mask-repeat: no-repeat;
    mask-position: center;
    mask-size: contain;
  }

  .log-search-motion:hover {
    color: var(--home-accent);
  }

  .log-search-motion:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .log-search-motion {
      display: none;
    }
  }

  @media (forced-colors: active) {
    .log-search-motion-icon {
      forced-color-adjust: none;
      background: ButtonText;
    }
  }

  @keyframes log-search-avatar-squish {
    0% {
      transform: scale(1, 1);
    }

    22% {
      transform: scale(1.26, 0.79);
    }

    54% {
      transform: scale(0.89, 1.13);
    }

    80% {
      transform: scale(1.04, 0.96);
    }

    100% {
      transform: scale(1, 1);
    }
  }

  .log-search-field {
    position: relative;
  }

  input {
    box-sizing: border-box;
    width: 100%;
    padding: 0.7rem 0.9rem;
    padding-inline-end: 3.5rem;
    font: inherit;
    color: inherit;
    background: var(--home-nav-background);
    border: 1px solid var(--home-nav-border);
    border-radius: 0.5rem;
  }

  input:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 2px;
  }

  input::-webkit-search-cancel-button {
    display: none;
  }

  .log-search-clear {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-end: 0.3rem;
    display: grid;
    place-items: center;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    font-size: 1.1rem;
    line-height: 1;
    color: inherit;
    cursor: pointer;
    background: none;
    border: 0;
    border-radius: 999px;
    translate: 0 -50%;
  }

  .log-search-clear:hover {
    color: var(--home-accent);
  }

  .log-search-clear:focus-visible {
    outline: 2px solid currentcolor;
    outline-offset: 2px;
  }

  .log-search-status {
    min-height: 1.4rem;
    margin: 0.5rem 0 0;
    font-size: 0.85rem;
  }

  .log-search-results {
    display: grid;
    gap: 1rem;
    padding: 0;
    margin: 1rem 0 0;
    list-style: none;
  }

  .log-search-empty {
    margin: 0.5rem 0 0;
  }

  .log-search-empty a {
    display: inline-flex;
    align-items: center;
    min-block-size: 2.75rem;
  }

  .log-search-empty a:hover {
    color: var(--home-accent);
  }

  .log-search-excerpt {
    margin: 0.25rem 0 0;
    font-size: 0.9rem;
  }

  mark {
    color: var(--home-background);
    background: var(--home-accent);
  }
</style>
