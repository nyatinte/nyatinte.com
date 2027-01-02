import { defineCollection } from "astro:content";
import type { Loader } from "astro/loaders";
import { loadArticlesFromDirectory } from "./lib/log/directory";

const articleDirectory = "src/content/log";

type LogArticleData = {
  date: string;
  description: string;
  image?: string;
  title: string;
  updated?: string;
};

const logArticleLoader: Loader = {
  load: async ({ generateDigest, parseData, store }) => {
    store.clear();
    for (const article of loadArticlesFromDirectory(articleDirectory)) {
      const data: LogArticleData = {
        date: article.date,
        description: article.description,
        title: article.title,
      };
      if (article.image) {
        data.image = article.image;
      }
      if (article.updated) {
        data.updated = article.updated;
      }
      const parsed = await parseData({ data, id: article.slug });
      store.set({
        body: article.body,
        data: parsed,
        digest: generateDigest(article.body),
        filePath: `${articleDirectory}/${article.slug}/index.md`,
        id: article.slug,
      });
    }
  },
  name: "nyatinte-log-articles",
};

export const collections = {
  log: defineCollection({ loader: logArticleLoader }),
};
