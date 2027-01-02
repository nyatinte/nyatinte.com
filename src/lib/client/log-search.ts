import type {
  SearchResponse,
  SearchResult,
  SearchStatus,
} from "../search/types";
import { createPenguin } from "./log-search-penguin";
import { onPageLoad } from "./page-lifecycle";

const engineLabel = "zbsearch";

const loadEngine = () =>
  import("../search/zb-client").then((module) => module.searchZbSearch);

type SearchEngine = (query: string) => Promise<SearchResponse>;

function updateQuery(value: string) {
  const next = new URL(location.href);
  if (value.trim()) {
    next.searchParams.set("q", value);
  } else {
    next.searchParams.delete("q");
  }
  history.replaceState(history.state, "", next);
}

function createResultItem(item: SearchResult) {
  const listItem = document.createElement("li");
  listItem.dataset.searchResultSlug = item.slug;
  const heading = document.createElement("h2");
  const link = document.createElement("a");
  link.href = item.url;
  link.textContent = item.title;
  heading.replaceChildren(link);
  const children: Array<Node> = [heading];
  if (item.excerptSegments.length > 0) {
    const excerpt = document.createElement("p");
    excerpt.className = "log-search-excerpt";
    const segments: Array<Node> = [];
    for (const segment of item.excerptSegments) {
      if (segment.mark) {
        const mark = document.createElement("mark");
        mark.textContent = segment.text;
        segments.push(mark);
      } else {
        segments.push(document.createTextNode(segment.text));
      }
    }
    excerpt.replaceChildren(...segments);
    children.push(excerpt);
  }
  listItem.replaceChildren(...children);
  return listItem;
}

function initLogSearch(section: HTMLElement, input: HTMLInputElement) {
  const clearButton =
    document.querySelector<HTMLButtonElement>(".log-search-clear");
  const avatarButton =
    document.querySelector<HTMLButtonElement>(".log-search-avatar");
  const avatarCanvas = document.querySelector<HTMLElement>(
    ".log-search-avatar-canvas",
  );
  const statusElement =
    document.querySelector<HTMLElement>(".log-search-status");
  const resultsList = document.querySelector<HTMLElement>(
    "[data-search-results]",
  );
  const emptyElement = document.querySelector<HTMLElement>(".log-search-empty");
  const listElement = document.querySelector<HTMLElement>("[data-log-list]");
  const paginationElement = document.querySelector<HTMLElement>(
    "[data-log-pagination]",
  );

  let enginePromise: Promise<SearchEngine> | null = null;
  let requestSeq = 0;
  let status: SearchStatus = "idle";
  let message = "";
  let results: Array<SearchResult> = [];
  let settledQuery = "";

  const penguin = avatarCanvas ? createPenguin(avatarCanvas) : null;
  if (penguin) {
    avatarButton?.setAttribute("data-ready", "");
  }

  function engine() {
    enginePromise ??= loadEngine().catch((error: unknown) => {
      enginePromise = null;
      throw error;
    });
    return enginePromise;
  }

  function statusText() {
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
  }

  function syncDom() {
    section.setAttribute("data-search-query", settledQuery);
    section.setAttribute("data-search-status", status);
    if (statusElement) {
      statusElement.textContent = statusText();
    }
    if (resultsList) {
      resultsList.replaceChildren(...results.map(createResultItem));
      resultsList.hidden = settledQuery === "" || results.length === 0;
    }
    if (emptyElement) {
      emptyElement.hidden = status !== "empty";
    }
    if (clearButton) {
      clearButton.hidden = input.value === "";
    }
    penguin?.setStatus(status);
  }

  function syncListVisibility() {
    const searching = input.value.trim() !== "";
    if (listElement) {
      listElement.hidden = searching;
    }
    if (paginationElement) {
      paginationElement.hidden = searching;
    }
  }

  function reset() {
    requestSeq += 1;
    results = [];
    settledQuery = "";
    status = "idle";
    message = "";
    syncDom();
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
    syncDom();
    try {
      const search = await engine();
      const response = await search(trimmed);
      if (seq !== requestSeq) {
        return;
      }
      results = response.results;
      status = response.status;
      message = response.message ?? "";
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
    syncDom();
  }

  const controller = new AbortController();
  const { signal } = controller;

  input.addEventListener(
    "input",
    () => {
      updateQuery(input.value);
      syncListVisibility();
      void refresh(input.value);
    },
    { signal },
  );
  input.addEventListener(
    "focus",
    () => {
      engine().catch(() => undefined);
    },
    { signal },
  );
  clearButton?.addEventListener(
    "click",
    () => {
      input.value = "";
      updateQuery("");
      syncListVisibility();
      void refresh("");
      input.focus();
    },
    { signal },
  );
  avatarButton?.addEventListener(
    "click",
    () => {
      penguin?.squish();
    },
    { signal },
  );

  section.dataset.searchEngine = engineLabel;
  const initialQuery = new URL(location.href).searchParams.get("q") ?? "";
  input.value = initialQuery;
  syncListVisibility();
  syncDom();
  void refresh(initialQuery);

  return () => {
    requestSeq += 1;
    controller.abort();
    penguin?.destroy();
  };
}

function bindLogSearch() {
  const section = document.querySelector<HTMLElement>("[data-search-engine]");
  const input = document.querySelector<HTMLInputElement>("#log-search-input");
  if (!section || !input) {
    return;
  }
  return initLogSearch(section, input);
}

export function startLogSearch() {
  onPageLoad(bindLogSearch);
}
