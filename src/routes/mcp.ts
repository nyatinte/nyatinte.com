import { env } from "cloudflare:workers";
import type { APIEvent } from "filesystem-routing/api";
import { handleMcpRequest } from "../lib/server/mcp/endpoint";

const handle = async (event: APIEvent) => {
  const response = await handleMcpRequest(event.request, env);
  return new Response(response.body, {
    headers: response.headers,
    status: response.status,
    statusText: response.statusText,
  });
};

export { handle as DELETE, handle as GET, handle as POST };
