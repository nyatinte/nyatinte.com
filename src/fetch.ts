import { cf, finalize } from "@astrojs/cloudflare/fetch";
import { astro, FetchState } from "astro/fetch";
import { handleRequest } from "./lib/server/request-handler";

async function renderWithAstro(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const state = new FetchState(request);
  const asset = await cf(state, env, ctx);
  if (asset) {
    return asset;
  }
  return finalize(state, await astro(state));
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handleRequest(request, (req) => renderWithAstro(req, env, ctx));
  },
};
