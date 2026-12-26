import type { Article } from "../../log/frontmatter";
import type { SearchResult } from "../../search/types";
import { createSearchEngine } from "./engine";
import { excerptSegments, extractPlainText } from "./extract";

export function createArticleSearch(
  module: WebAssembly.Module,
  articles: ReadonlyArray<Article>,
) {
  const search = createSearchEngine(
    module,
    articles.map(({ body, description, slug, title }) => ({
      content: extractPlainText(body),
      description,
      slug,
      title,
    })),
  );
  return (query: string): Array<SearchResult> =>
    search(query).map(({ content, slug, title }) => ({
      excerptSegments: excerptSegments(content, query),
      slug,
      title,
    }));
}
