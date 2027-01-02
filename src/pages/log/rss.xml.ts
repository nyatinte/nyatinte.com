import type { APIRoute } from "astro";
import { articles } from "../../lib/log/articles";
import { buildRssXml } from "../../lib/log/rss";

export const prerender = false;

const headers = {
  "Cache-Control": "public, max-age=3600",
  "Content-Type": "application/rss+xml; charset=utf-8",
};

export const GET: APIRoute = () =>
  new Response(buildRssXml(articles), { headers });

export const HEAD: APIRoute = () => new Response(null, { headers });
