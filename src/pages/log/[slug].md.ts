import type { APIRoute, GetStaticPaths } from "astro";
import { loadCopyMarkdown } from "../../lib/log/article-source";
import { loadLogArticles } from "../../lib/log/render-article";

export const prerender = true;

export const getStaticPaths = (async () => {
  const articles = await loadLogArticles();
  return articles.map((article) => ({ params: { slug: article.slug } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const markdown = params.slug
    ? await loadCopyMarkdown(params.slug)
    : undefined;
  if (markdown === undefined) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
