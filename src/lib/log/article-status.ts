import { createContext, createSignal, useContext } from "solid-js";

export function createArticleStatus() {
  const [missingSlug, setMissingSlug] = createSignal<string | null>(null);
  return { missingSlug, setMissingSlug };
}

export type ArticleStatus = ReturnType<typeof createArticleStatus>;

export const ArticleStatusContext = createContext<ArticleStatus>();

export function useArticleStatus() {
  return useContext(ArticleStatusContext);
}
