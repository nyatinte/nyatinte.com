import { wantsMarkdown } from "./agent-ready/accept";
import { canonicalSiteUrl } from "./agent-ready/constants";
import { agentResponseHeaders, markdownResponse } from "./agent-ready/headers";
import { renderAgentMarkdown } from "./agent-ready/markdown";
import { type AgentRoute, matchAgentRoute } from "./agent-ready/routes";
import { buildCspHeader, createCspNonce, stampInlineScriptNonces } from "./csp";
import { legacyDoneLocation } from "./legacy-redirect";

const agentReadMethods = new Set(["GET", "HEAD"]);

function isAgentReadMethod(method: string) {
  return agentReadMethods.has(method);
}

function shouldEnrichResponse(route: AgentRoute, status: number) {
  return (
    route.kind === "home" ||
    route.kind === "log-list" ||
    route.kind === "log-detail" ||
    (route.kind === "not-found" && status === 404)
  );
}

async function finalizeHtmlResponse(
  response: Response,
  options: {
    enrichHeaders?: (headers: Headers) => void;
    head: boolean;
    pathname: string;
  },
): Promise<Response> {
  const headers = new Headers(response.headers);
  options.enrichHeaders?.(headers);
  const contentType = headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) {
    return new Response(response.body, {
      headers,
      status: response.status,
      statusText: response.statusText,
    });
  }

  const nonce = createCspNonce();
  headers.set(
    "content-security-policy",
    buildCspHeader(options.pathname, nonce),
  );
  if (response.body === null) {
    return new Response(null, {
      headers,
      status: response.status,
      statusText: response.statusText,
    });
  }

  const body = stampInlineScriptNonces(await response.text(), nonce);
  headers.set(
    "content-length",
    String(new TextEncoder().encode(body).byteLength),
  );
  return new Response(options.head ? null : body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
}

export async function handleRequest(
  request: Request,
  render: (request: Request) => Promise<Response>,
): Promise<Response> {
  const { pathname } = new URL(request.url);

  const legacyLocation = legacyDoneLocation(pathname);
  if (legacyLocation) {
    return new Response(null, {
      headers: { location: legacyLocation },
      status: 301,
    });
  }

  const route = matchAgentRoute(pathname);
  if (isAgentReadMethod(request.method) && wantsMarkdown(request) && route) {
    const rendered = renderAgentMarkdown(route);
    const body = request.method === "HEAD" ? null : rendered.body;
    return markdownResponse(body, {
      canonicalUrl: rendered.canonicalUrl,
      status: rendered.status,
    });
  }

  const response = await render(request);
  const enrichedRoute =
    isAgentReadMethod(request.method) &&
    route &&
    shouldEnrichResponse(route, response.status)
      ? route
      : null;
  return finalizeHtmlResponse(response, {
    enrichHeaders: enrichedRoute
      ? (headers) => {
          const enriched = agentResponseHeaders({
            canonicalUrl: canonicalSiteUrl(enrichedRoute.canonicalPath),
            existingVary: headers.get("Vary"),
            includeAlternateLink: true,
          });
          for (const [key, value] of enriched.entries()) {
            headers.set(key, value);
          }
        }
      : undefined,
    head: request.method === "HEAD",
    pathname,
  });
}
