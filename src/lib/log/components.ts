import type { Component } from "solid-js";
import { articleFileName } from "./file-name";

const extensionPattern = /\.(md|mdx)$/u;

interface ArticleModule {
  default: Component;
}

const modules = import.meta.glob<ArticleModule>(
  "../../content/log/*/index.{md,mdx}",
  { eager: true },
);
import.meta.glob("../../content/log/*/article.css", { eager: true });

const components = new Map(
  Object.entries(modules).map(([path, module]) => [
    articleFileName(path).replace(extensionPattern, ""),
    module.default,
  ]),
);

export function articleComponent(slug: string) {
  return components.get(slug);
}
