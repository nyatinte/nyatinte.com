import { markdownContentType } from "../lib/server/agent-ready/constants";
import { buildLlmsTxt } from "../lib/server/agent-ready/llms-txt";

const headers = {
  "Cache-Control": "public, max-age=3600",
  "Content-Type": markdownContentType,
};

export function GET() {
  return new Response(buildLlmsTxt(), {
    headers,
    statusText: "",
  });
}

export function HEAD() {
  return new Response(null, { headers, statusText: "" });
}
