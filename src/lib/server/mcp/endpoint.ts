import {
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { type AccessEnvironment, authenticateAccessRequest } from "./access";
import { handleSiteMcpRequest } from "./server";

const allowedHostnames = ["nyatinte.com", "localhost", "127.0.0.1"];
const rateLimitPeriodSeconds = 60;

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface McpEnvironment extends AccessEnvironment {
  MCP_IDENTITY_RATE_LIMITER?: RateLimiter;
  MCP_IP_RATE_LIMITER?: RateLimiter;
}

function clientIpKey(request: Request): string {
  const ip = request.headers.get("CF-Connecting-IP")?.trim();
  return `ip:${ip || "unknown"}`;
}

function rateLimitResponse(): Response {
  return Response.json(
    { error: "Too many requests." },
    {
      headers: {
        "cache-control": "no-store",
        "retry-after": String(rateLimitPeriodSeconds),
      },
      status: 429,
    },
  );
}

async function checkRateLimit(
  limiter: RateLimiter | undefined,
  key: string,
): Promise<Response | null> {
  if (limiter === undefined) {
    return null;
  }
  const { success } = await limiter.limit({ key });
  return success ? null : rateLimitResponse();
}

export async function handleMcpRequest(
  request: Request,
  environment: McpEnvironment,
): Promise<Response> {
  const headerError =
    hostHeaderValidationResponse(request, allowedHostnames) ??
    originValidationResponse(request, allowedHostnames);
  if (headerError) {
    return headerError;
  }

  const ipLimitResponse = await checkRateLimit(
    environment.MCP_IP_RATE_LIMITER,
    clientIpKey(request),
  );
  if (ipLimitResponse) {
    return ipLimitResponse;
  }

  const auth = await authenticateAccessRequest(request, environment);
  if (!auth.ok) {
    return auth.response;
  }

  const identityLimitResponse = await checkRateLimit(
    environment.MCP_IDENTITY_RATE_LIMITER,
    `identity:${auth.auth.clientId}`,
  );
  if (identityLimitResponse) {
    return identityLimitResponse;
  }

  return handleSiteMcpRequest(request, auth.auth);
}
