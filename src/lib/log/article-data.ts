import type { TocHeading } from "./toc";

export interface ArticleSummary {
  date: string;
  description: string;
  slug: string;
  title: string;
}

export interface ArticlePageData extends ArticleSummary {
  extension: "md" | "mdx";
  headings: Array<TocHeading>;
  image?: string;
  source?: string;
  updated?: string;
}
