import type { StartMiddleware } from "@solidjs/vite-plugin";
import { createAPIHandler } from "filesystem-routing/api";
import routes from "virtual:file-routes";
import { wantsMarkdown } from "./lib/server/agent-ready/accept";
import { canonicalSiteUrl } from "./lib/server/agent-ready/constants";
import {
  agentResponseHeaders,
  markdownResponse,
} from "./lib/server/agent-ready/headers";
import { renderAgentMarkdown } from "./lib/server/agent-ready/markdown";
import { matchAgentRoute } from "./lib/server/agent-ready/routes";
import { buildContentSecurityPolicy, createCspNonce } from "./lib/server/csp";
import { articles, getArticle } from "./lib/log/articles";
import { logPageCount, parseLogPageParam } from "./lib/log/pagination";
import { legacyDoneLocation } from "./lib/server/legacy-redirect";

const api = createAPIHandler(routes);

const agentReadMethods = new Set(["GET", "HEAD"]);
const mutatingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const formContentTypes = new Set([
  "application/x-www-form-urlencoded",
  "multipart/form-data",
  "text/plain",
]);

function isAgentReadMethod(method: string) {
  return agentReadMethods.has(method);
}

function isFormContentType(request: Request) {
  const contentType = request.headers.get("content-type");
  const type = contentType?.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  return type === "" || formContentTypes.has(type);
}

function csrfResponse(request: Request, url: URL) {
  if (
    !isFormContentType(request) ||
    !mutatingMethods.has(request.method) ||
    request.headers.get("origin") === url.origin
  ) {
    return null;
  }
  const message = `Cross-site ${request.method} form submissions are forbidden`;
  if (request.headers.get("accept") === "application/json") {
    return Response.json({ message }, { status: 403 });
  }
  const body = new TextEncoder().encode(message);
  return new Response(body, {
    headers: { "content-length": String(body.byteLength) },
    status: 403,
  });
}

function shouldEnrichResponse(
  route: NonNullable<ReturnType<typeof matchAgentRoute>>,
  status: number,
) {
  return (
    route.kind === "home" ||
    route.kind === "log-list" ||
    route.kind === "log-detail" ||
    (route.kind === "not-found" && status === 404)
  );
}

const markMissingPage: StartMiddleware = (event, next) => {
  const url = new URL(event.request.url);
  const route = matchAgentRoute(url.pathname);
  if (route?.kind === "log-detail" && !getArticle(route.slug)) {
    event.locals.articleMissing = true;
  }
  if (route?.kind === "log-list") {
    const parsed = parseLogPageParam(url.searchParams.get("page"));
    event.locals.logPageMissing =
      parsed.kind === "invalid" ||
      (parsed.kind === "page" && parsed.page > logPageCount(articles.length));
  }
  return next();
};

const contentSecurityPolicy: StartMiddleware = async (event, next) => {
  const nonce = createCspNonce();
  event.nonce = { script: nonce, style: false };
  const response = await next();
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", buildContentSecurityPolicy(nonce));
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
};

const redirectAndNegotiate: StartMiddleware = (event, next) => {
  const url = new URL(event.request.url);
  const csrf = csrfResponse(event.request, url);
  if (csrf) {
    return csrf;
  }
  if (url.pathname === "/log" && url.searchParams.get("page") === "1") {
    url.searchParams.delete("page");
    return new Response(null, {
      headers: { location: `${url.pathname}${url.search}` },
      status: 301,
    });
  }

  const legacyLocation = legacyDoneLocation(url.pathname);
  if (legacyLocation) {
    return new Response(null, {
      headers: { location: legacyLocation },
      status: 301,
    });
  }

  const route = matchAgentRoute(url.pathname);
  if (
    isAgentReadMethod(event.request.method) &&
    route &&
    wantsMarkdown(event.request)
  ) {
    const rendered = renderAgentMarkdown(route);
    return markdownResponse(
      event.request.method === "HEAD" ? null : rendered.body,
      {
        canonicalUrl: rendered.canonicalUrl,
        status: rendered.status,
      },
    );
  }

  return next();
};

const enrichPageHeaders: StartMiddleware = async (event, next) => {
  const response = await next();
  const url = new URL(event.request.url);
  const route = matchAgentRoute(url.pathname);
  if (
    !(
      isAgentReadMethod(event.request.method) &&
      route &&
      shouldEnrichResponse(route, response.status)
    )
  ) {
    return response;
  }

  const headers = new Headers(response.headers);
  const enriched = agentResponseHeaders({
    canonicalUrl: canonicalSiteUrl(route.canonicalPath),
    existingVary: headers.get("Vary"),
    includeAlternateLink: true,
  });
  const alternateLink = enriched.get("Link");
  if (alternateLink) {
    const existingLink = headers.get("Link");
    headers.set(
      "Link",
      existingLink ? `${existingLink}, ${alternateLink}` : alternateLink,
    );
  }
  headers.set("Vary", enriched.get("Vary") ?? "Accept");
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
};

export default [
  contentSecurityPolicy,
  redirectAndNegotiate,
  api,
  enrichPageHeaders,
  markMissingPage,
];
