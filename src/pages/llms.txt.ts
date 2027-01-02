import type { APIRoute } from "astro";
import { markdownContentType } from "../lib/server/agent-ready/constants";
import { buildLlmsTxt } from "../lib/server/agent-ready/llms-txt";

export const prerender = false;

const headers = {
  "Cache-Control": "public, max-age=3600",
  "Content-Type": markdownContentType,
};

export const GET: APIRoute = () => new Response(buildLlmsTxt(), { headers });

export const HEAD: APIRoute = () => new Response(null, { headers });
