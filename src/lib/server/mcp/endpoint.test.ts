import type { RequestEvent } from "@sveltejs/kit";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { handle } from "../../../hooks.server";
import { GET as getLlmsTxt } from "../../../routes/llms.txt/+server";
import { GET as getRssXml } from "../../../routes/log/rss.xml/+server";
import {
  DELETE as mcpDelete,
  GET as mcpGet,
  POST as mcpPost,
} from "../../../routes/mcp/+server";
import { GET as getSitemapXml } from "../../../routes/sitemap.xml/+server";
import { handleMcpRequest, type McpEnvironment } from "./endpoint";

const AUDIENCE = "mcp-app-audience";

afterEach(() => vi.unstubAllGlobals());

function createLimiter(
  outcome: { success: boolean } | Error = { success: true },
) {
  const limit = vi.fn(async (_options: { key: string }) => {
    if (outcome instanceof Error) {
      throw outcome;
    }
    return outcome;
  });
  return { limit };
}

async function signedTokenWithFetchSpy(options: {
  issuer: string;
  subject?: string;
  commonName?: string;
  type?: string;
}) {
  const { privateKey, publicKey } = await generateKeyPair("ES256");
  const jwk = await exportJWK(publicKey);
  Object.assign(jwk, { alg: "ES256", kid: "test-key", use: "sig" });
  const fetchSpy = vi.fn(() =>
    Promise.resolve(
      Response.json(
        { keys: [jwk] },
        { headers: { "cache-control": "public, max-age=60" } },
      ),
    ),
  );
  vi.stubGlobal("fetch", fetchSpy);

  const token = await new SignJWT({
    email: "owner@example.com",
    ...(options.commonName !== undefined && {
      common_name: options.commonName,
    }),
    ...(options.type !== undefined && { type: options.type }),
  })
    .setProtectedHeader({ alg: "ES256", kid: "test-key" })
    .setIssuer(options.issuer)
    .setAudience(AUDIENCE)
    .setSubject(options.subject ?? "access-user-123")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
  return { fetchSpy, token };
}

function mcpRequest(options: {
  method?: string;
  token?: string;
  ip?: string;
  host?: string;
  origin?: string;
}) {
  const host = options.host ?? "nyatinte.com";
  return new Request(`https://${host}/mcp`, {
    headers: {
      Host: host,
      ...(options.origin !== undefined && { Origin: options.origin }),
      ...(options.token !== undefined && {
        "Cf-Access-Jwt-Assertion": options.token,
      }),
      ...(options.ip !== undefined && { "CF-Connecting-IP": options.ip }),
    },
    method: options.method ?? "POST",
  });
}

function requestEventFor(request: Request, env: McpEnvironment): RequestEvent {
  const event: Partial<RequestEvent> = {
    cookies: {
      delete: () => undefined,
      get: () => undefined,
      getAll: () => [],
      parse: () => ({ name: "", value: "" }),
      serialize: () => "",
      set: () => undefined,
    },
    fetch: globalThis.fetch,
    getClientAddress: () => "127.0.0.1",
    isDataRequest: false,
    isRemoteRequest: false,
    isSubRequest: false,
    locals: {},
    params: {},
    platform: { env: env as Cloudflare.Env },
    request,
    route: { id: "/mcp" as const },
    setHeaders: () => undefined,
    tracing: {
      current: undefined,
      enabled: false,
      root: undefined,
    } as RequestEvent["tracing"],
    url: new URL(request.url),
  };
  return event as RequestEvent;
}

async function expectRateLimitedResponse(response: Response) {
  expect(response.status).toBe(429);
  expect(response.headers.get("retry-after")).toBe("60");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ error: "Too many requests." });
}

test("passes through when under both IP and identity limits for a user JWT", async () => {
  const issuer = `https://limit-user-${crypto.randomUUID()}.cloudflareaccess.com`;
  const { token } = await signedTokenWithFetchSpy({ issuer });
  const ipLimiter = createLimiter({ success: true });
  const identityLimiter = createLimiter({ success: true });

  const response = await handleMcpRequest(
    mcpRequest({ ip: "203.0.113.10", token }),
    {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: issuer,
      MCP_IDENTITY_RATE_LIMITER: identityLimiter,
      MCP_IP_RATE_LIMITER: ipLimiter,
    },
  );

  expect(response.status).not.toBe(401);
  expect(response.status).not.toBe(429);
  expect(response.status).not.toBe(503);
  expect(ipLimiter.limit).toHaveBeenCalledTimes(1);
  expect(ipLimiter.limit).toHaveBeenCalledWith({ key: "ip:203.0.113.10" });
  expect(identityLimiter.limit).toHaveBeenCalledTimes(1);
  expect(identityLimiter.limit).toHaveBeenCalledWith({
    key: "identity:access-user-123",
  });
});

test("uses the service token client ID as the identity key", async () => {
  const issuer = `https://limit-svc-${crypto.randomUUID()}.cloudflareaccess.com`;
  const { token } = await signedTokenWithFetchSpy({
    commonName: "service-client.access",
    issuer,
    subject: "",
    type: "app",
  });
  const ipLimiter = createLimiter({ success: true });
  const identityLimiter = createLimiter({ success: true });

  const response = await handleMcpRequest(
    mcpRequest({ ip: "198.51.100.7", token }),
    {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: issuer,
      MCP_IDENTITY_RATE_LIMITER: identityLimiter,
      MCP_IP_RATE_LIMITER: ipLimiter,
    },
  );

  expect(response.status).not.toBe(401);
  expect(response.status).not.toBe(429);
  expect(response.status).not.toBe(503);
  expect(identityLimiter.limit).toHaveBeenCalledTimes(1);
  expect(identityLimiter.limit).toHaveBeenCalledWith({
    key: "identity:service-client.access",
  });
});

test.each([
  ["GET", mcpGet],
  ["POST", mcpPost],
  ["DELETE", mcpDelete],
] as const)(
  "returns 429 before JWT verification when IP limit is exceeded for %s",
  async (method, routeHandler) => {
    const issuer = `https://limit-ip-${crypto.randomUUID()}.cloudflareaccess.com`;
    const { fetchSpy, token } = await signedTokenWithFetchSpy({ issuer });
    const ipLimiter = createLimiter({ success: false });
    const identityLimiter = createLimiter({ success: true });

    const response = await routeHandler(
      requestEventFor(mcpRequest({ ip: "203.0.113.42", method, token }), {
        ACCESS_AUDIENCE: AUDIENCE,
        ACCESS_TEAM_DOMAIN: issuer,
        MCP_IDENTITY_RATE_LIMITER: identityLimiter,
        MCP_IP_RATE_LIMITER: ipLimiter,
      }),
    );

    await expectRateLimitedResponse(response);
    expect(ipLimiter.limit).toHaveBeenCalledWith({ key: "ip:203.0.113.42" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(identityLimiter.limit).not.toHaveBeenCalled();
  },
);

test.each([
  [undefined, "ip:unknown"],
  ["   ", "ip:unknown"],
  [" 203.0.113.5 ", "ip:203.0.113.5"],
])(
  "normalizes CF-Connecting-IP header %j to key %s",
  async (ip, expectedKey) => {
    const ipLimiter = createLimiter({ success: false });

    const response = await handleMcpRequest(mcpRequest({ ip }), {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: "https://unit-test.cloudflareaccess.com",
      MCP_IP_RATE_LIMITER: ipLimiter,
    });

    await expectRateLimitedResponse(response);
    expect(ipLimiter.limit).toHaveBeenCalledWith({ key: expectedKey });
  },
);

test("returns 429 when post-auth identity limit is exceeded", async () => {
  const issuer = `https://limit-id-${crypto.randomUUID()}.cloudflareaccess.com`;
  const { token } = await signedTokenWithFetchSpy({ issuer });
  const ipLimiter = createLimiter({ success: true });
  const identityLimiter = createLimiter({ success: false });

  const response = await handleMcpRequest(
    mcpRequest({ ip: "203.0.113.10", token }),
    {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: issuer,
      MCP_IDENTITY_RATE_LIMITER: identityLimiter,
      MCP_IP_RATE_LIMITER: ipLimiter,
    },
  );

  await expectRateLimitedResponse(response);
  expect(ipLimiter.limit).toHaveBeenCalledWith({ key: "ip:203.0.113.10" });
  expect(identityLimiter.limit).toHaveBeenCalledWith({
    key: "identity:access-user-123",
  });
});

test("does not call the identity limiter when Access authentication fails", async () => {
  const ipLimiter = createLimiter({ success: true });
  const identityLimiter = createLimiter({ success: true });

  const response = await handleMcpRequest(mcpRequest({ ip: "203.0.113.10" }), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: "https://unit-test.cloudflareaccess.com",
    MCP_IDENTITY_RATE_LIMITER: identityLimiter,
    MCP_IP_RATE_LIMITER: ipLimiter,
  });

  expect(response.status).toBe(401);
  expect(ipLimiter.limit).toHaveBeenCalledTimes(1);
  expect(identityLimiter.limit).not.toHaveBeenCalled();
});

test("rejects untrusted host or origin before calling either limiter", async () => {
  const ipLimiter = createLimiter({ success: true });
  const identityLimiter = createLimiter({ success: true });

  const response = await handleMcpRequest(
    mcpRequest({
      host: "attacker.example",
      ip: "203.0.113.10",
      origin: "https://attacker.example",
    }),
    {
      MCP_IDENTITY_RATE_LIMITER: identityLimiter,
      MCP_IP_RATE_LIMITER: ipLimiter,
    },
  );

  expect(response.status).toBe(403);
  expect(ipLimiter.limit).not.toHaveBeenCalled();
  expect(identityLimiter.limit).not.toHaveBeenCalled();
});

test("skips rate limiting when both bindings are undefined", async () => {
  const issuer = `https://limit-missing-${crypto.randomUUID()}.cloudflareaccess.com`;
  const { token } = await signedTokenWithFetchSpy({ issuer });

  const response = await handleMcpRequest(
    mcpRequest({ ip: "203.0.113.10", token }),
    {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: issuer,
    },
  );

  expect(response.status).not.toBe(401);
  expect(response.status).not.toBe(429);
  expect(response.status).not.toBe(503);
});

test("propagates errors thrown by the IP limiter", async () => {
  const ipLimiter = createLimiter(new Error("rate limit failure"));

  await expect(
    handleMcpRequest(mcpRequest({ ip: "203.0.113.10" }), {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: "https://unit-test.cloudflareaccess.com",
      MCP_IP_RATE_LIMITER: ipLimiter,
    }),
  ).rejects.toThrow("rate limit failure");
});

test("propagates errors thrown by the identity limiter", async () => {
  const issuer = `https://limit-err-${crypto.randomUUID()}.cloudflareaccess.com`;
  const { token } = await signedTokenWithFetchSpy({ issuer });
  const ipLimiter = createLimiter({ success: true });
  const identityLimiter = createLimiter(new Error("rate limit failure"));

  await expect(
    handleMcpRequest(mcpRequest({ ip: "203.0.113.10", token }), {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: issuer,
      MCP_IDENTITY_RATE_LIMITER: identityLimiter,
      MCP_IP_RATE_LIMITER: ipLimiter,
    }),
  ).rejects.toThrow("rate limit failure");
});

test("non-limited paths never call either rate limiter", async () => {
  const ipLimiter = createLimiter({ success: false });
  const identityLimiter = createLimiter({ success: false });
  const env = {
    MCP_IDENTITY_RATE_LIMITER: identityLimiter,
    MCP_IP_RATE_LIMITER: ipLimiter,
  };

  for (const path of [
    "/",
    "/log",
    "/llms.txt",
    "/log/rss.xml",
    "/sitemap.xml",
  ]) {
    const response = await handle({
      event: requestEventFor(new Request(`https://nyatinte.com${path}`), env),
      resolve: async () => new Response("ok", { status: 200 }),
    });
    expect(response.status, path).toBe(200);
  }

  for (const [path, routeHandler] of [
    ["/llms.txt", getLlmsTxt],
    ["/log/rss.xml", getRssXml],
    ["/sitemap.xml", getSitemapXml],
  ] as const) {
    const response = await routeHandler(
      requestEventFor(new Request(`https://nyatinte.com${path}`), env) as never,
    );
    expect(response.status, path).toBe(200);
  }

  expect(ipLimiter.limit).not.toHaveBeenCalled();
  expect(identityLimiter.limit).not.toHaveBeenCalled();
});
