import { useLocation, useNavigate } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import type {
  SearchResponse,
  SearchResult,
  SearchStatus,
} from "../search/types";
import { LogArticleTitle } from "./log-article-title";
import "./log-search.css";

const engineLabel = "zbsearch";

const loadEngine = () =>
  import("../search/zb-client").then((module) => module.searchZbSearch);

let enginePromise: Promise<(value: string) => Promise<SearchResponse>> | null =
  null;

function engine() {
  enginePromise ??= loadEngine().catch((error: unknown) => {
    enginePromise = null;
    throw error;
  });
  return enginePromise;
}

export function LogSearch() {
  const location = useLocation();
  const navigate = useNavigate();
  const [settledQuery, setSettledQuery] = createSignal("");
  const [status, setStatus] = createSignal<SearchStatus>("idle");
  const [message, setMessage] = createSignal("");
  const [results, setResults] = createSignal<Array<SearchResult>>([]);
  const [inputElement, setInputElement] = createSignal<HTMLInputElement>();
  const [requestSeq, setRequestSeq] = createSignal(0);

  const query = createMemo(
    () => new URLSearchParams(location.search).get("q") ?? "",
  );

  function reset() {
    setRequestSeq((seq) => seq + 1);
    setResults([]);
    setSettledQuery("");
    setStatus("idle");
    setMessage("");
  }

  async function refresh(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      reset();
      return;
    }
    setRequestSeq((seq) => seq + 1);
    const seq = requestSeq();
    setStatus("loading");
    setMessage("");
    try {
      const search = await engine();
      const response = await search(trimmed);
      if (seq !== requestSeq()) {
        return;
      }
      setResults(response.results);
      setStatus(response.status);
      setMessage(response.message ?? "");
      setSettledQuery(trimmed);
    } catch {
      if (seq !== requestSeq()) {
        return;
      }
      setResults([]);
      setStatus("error");
      setMessage("検索に失敗しました");
      setSettledQuery(trimmed);
    }
  }

  function updateQuery(value: string) {
    const params = new URLSearchParams(location.search);
    if (value.trim()) {
      params.set("q", value);
    } else {
      params.delete("q");
    }
    const search = params.toString();
    const target = `${location.pathname}${search ? `?${search}` : ""}${location.hash}`;
    navigate(target, { replace: true, scroll: false });
  }

  function clear() {
    updateQuery("");
    inputElement()?.focus();
  }

  createEffect(
    () => query(),
    (value) => {
      void refresh(value);
    },
  );

  const statusText = createMemo(() => {
    const current = status();
    if (current === "loading") {
      return "検索中…";
    }
    if (current === "ready") {
      return `${results().length} 件見つかりました`;
    }
    if (current === "empty") {
      return "一致する記事はありません";
    }
    return message();
  });

  return (
    <section
      aria-label="記事を検索"
      class="log-search"
      data-search-engine={engineLabel}
      data-search-query={settledQuery()}
      data-search-status={status()}
    >
      <label class="log-search-label" for="log-search-input">
        記事を検索
      </label>
      <div class="log-search-field">
        <input
          autocomplete="off"
          id="log-search-input"
          name="q"
          onFocus={() => {
            engine().catch(() => undefined);
          }}
          onInput={(event) => {
            updateQuery(event.currentTarget.value);
          }}
          placeholder="記事を検索..."
          ref={(element) => {
            setInputElement(element);
          }}
          type="search"
          value={query()}
        />
        <Show when={query() !== ""}>
          <button
            aria-label="検索語を消す"
            class="log-search-clear"
            onClick={clear}
            type="button"
          >
            ×
          </button>
        </Show>
      </div>
      <p aria-live="polite" class="log-search-status" role="status">
        {statusText()}
      </p>
      <Show when={settledQuery() !== "" && results().length > 0}>
        <ol class="log-search-results" data-search-results role="list">
          <For each={results()}>
            {(item) => (
              <li data-search-result-slug={item.slug}>
                <LogArticleTitle href={item.url} title={item.title} />
                <Show when={item.excerptSegments.length > 0}>
                  <p class="log-search-excerpt">
                    <For each={item.excerptSegments}>
                      {(segment) => (
                        <Show fallback={segment.text} when={segment.mark}>
                          <mark>{segment.text}</mark>
                        </Show>
                      )}
                    </For>
                  </p>
                </Show>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <Show when={status() === "empty"}>
        <p class="log-search-empty">
          <a href="/log">すべての記事を見る</a>
        </p>
      </Show>
    </section>
  );
}
