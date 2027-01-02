import type { Component } from "svelte";
import { articleFileName } from "./file-name";

const extensionPattern = /\.md$/u;

interface ArticleModule {
  default: Component;
}

const modules = import.meta.glob<ArticleModule>("../../content/log/*/index.md");

const loaders = new Map(
  Object.entries(modules).map(([path, loader]) => [
    articleFileName(path).replace(extensionPattern, ""),
    loader,
  ]),
);

export async function loadArticleComponent(slug: string) {
  const loader = loaders.get(slug);
  if (!loader) {
    return null;
  }
  const module = await loader();
  return module.default;
}
