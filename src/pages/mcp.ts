import type { APIRoute } from "astro";
import { handleMcpRequest } from "../lib/server/mcp/endpoint";

export const prerender = false;

const handle: APIRoute = async ({ request }) =>
  handleMcpRequest(request, (await import("cloudflare:workers")).env);

export { handle as DELETE, handle as GET, handle as POST };
