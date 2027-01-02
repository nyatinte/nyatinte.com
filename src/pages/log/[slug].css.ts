import type { APIRoute, GetStaticPaths } from "astro";
import {
  extractArticleCss,
  loadLogArticles,
} from "../../lib/log/render-article";

interface Props {
  css: string;
}

export const prerender = true;

export const getStaticPaths = (async () => {
  const articles = await loadLogArticles();
  return articles.flatMap((article) => {
    const css = extractArticleCss(article.body);
    return css === ""
      ? []
      : [{ params: { slug: article.slug }, props: { css } }];
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute<Props> = ({ props }) =>
  new Response(props.css, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
