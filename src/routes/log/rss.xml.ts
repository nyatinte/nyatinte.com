import { articles } from "../../lib/log/articles";
import { buildRssXml } from "../../lib/log/rss";

const headers = {
  "Cache-Control": "public, max-age=3600",
  "Content-Type": "application/rss+xml; charset=utf-8",
};

export function GET() {
  return new Response(buildRssXml(articles), {
    headers,
    statusText: "",
  });
}

export function HEAD() {
  return new Response(null, { headers, statusText: "" });
}
