import { json } from "@sveltejs/kit";
import { articles } from "../../../lib/log/articles";
import { createArticleSearch } from "../../../lib/server/search/articles";
import searchModule from "../../../lib/server/search/search.wasm";
import type { RequestHandler } from "./$types";

let searchArticles: ReturnType<typeof createArticleSearch> | undefined;

export const GET: RequestHandler = ({ url }) => {
  searchArticles ??= createArticleSearch(searchModule, articles);
  try {
    return json(searchArticles(url.searchParams.get("q") ?? ""), {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    searchArticles = undefined;
    throw error;
  }
};
