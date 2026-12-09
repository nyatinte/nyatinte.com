import { query } from "@solidjs/router";
import type { ArticlePageData, ArticleSummary } from "./article-data";
import { articles, getArticle } from "./articles";
import { stripSvelteBlocks } from "./strip-svelte-blocks";
import { extractHeadings } from "./toc";

export const getArticleSummaries = query(
  async (): Promise<Array<ArticleSummary>> => {
    "use server";
    return articles.map(({ date, description, slug, title }) => ({
      date,
      description,
      slug,
      title,
    }));
  },
  "log-articles",
);

export const getArticlePage = query(
  async (
    slug: string,
    includeSource: boolean,
  ): Promise<ArticlePageData | null> => {
    "use server";
    const article = getArticle(slug);
    if (!article) {
      return null;
    }
    const { body, source, ...meta } = article;
    const page: ArticlePageData = {
      ...meta,
      headings: extractHeadings(body),
    };
    if (includeSource) {
      page.source = source;
    }
    return page;
  },
  "log-article",
);

export async function getArticleCopyMarkdown(slug: string) {
  "use server";
  const article = getArticle(slug);
  return article ? stripSvelteBlocks(article.source) : null;
}
