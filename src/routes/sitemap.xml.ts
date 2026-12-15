import { buildSitemapXml } from "../lib/server/agent-ready/sitemap";

const headers = {
  "Cache-Control": "public, max-age=3600",
  "Content-Type": "application/xml; charset=utf-8",
};

export function GET() {
  return new Response(buildSitemapXml(), {
    headers,
    statusText: "",
  });
}
