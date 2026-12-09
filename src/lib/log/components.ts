import { lazy, type Component } from "solid-js";
import { articleFileName } from "./file-name";

const extensionPattern = /\.(md|mdx)$/u;

interface ArticleModule {
  default: Component;
}

const modules = import.meta.glob<ArticleModule>(
  "../../content/log/*/index.{md,mdx}",
);
import.meta.glob("../../content/log/*/article.css", { eager: true });

const loaders = new Map(
  Object.entries(modules).map(([path, loader]) => [
    articleFileName(path).replace(extensionPattern, ""),
    loader,
  ]),
);

const components = new Map<string, Component>();

export function articleComponent(slug: string) {
  const cached = components.get(slug);
  if (cached) {
    return cached;
  }
  const loader = loaders.get(slug);
  if (!loader) {
    return undefined;
  }
  const component = lazy(loader);
  components.set(slug, component);
  return component;
}
