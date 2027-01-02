import type { APIRoute } from "astro";
import { buildSitemapXml } from "../lib/server/agent-ready/sitemap";

export const prerender = false;

export const GET: APIRoute = () =>
  new Response(buildSitemapXml(), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
