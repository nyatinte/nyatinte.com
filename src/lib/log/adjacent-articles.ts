export interface AdjacentArticle {
  slug: string;
  title: string;
}

export interface AdjacentArticles {
  previous: AdjacentArticle | undefined;
  next: AdjacentArticle | undefined;
}

export function adjacentArticles(
  articles: ReadonlyArray<AdjacentArticle>,
  slug: string,
): AdjacentArticles {
  const index = articles.findIndex((article) => article.slug === slug);
  if (index === -1) {
    return { previous: undefined, next: undefined };
  }
  const previous = articles[index - 1];
  const next = articles[index + 1];
  return {
    previous: previous
      ? { slug: previous.slug, title: previous.title }
      : undefined,
    next: next ? { slug: next.slug, title: next.title } : undefined,
  };
}
