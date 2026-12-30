import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { authenticateAccessRequest } from "./access";
import { handleMcpRequest } from "./endpoint";

const AUDIENCE = "mcp-app-audience";

afterEach(() => vi.unstubAllGlobals());

async function signedToken(options: {
  audience?: string;
  issuer: string;
  subject?: string;
  commonName?: unknown;
  type?: string;
}) {
  const { privateKey, publicKey } = await generateKeyPair("ES256");
  const jwk = await exportJWK(publicKey);
  Object.assign(jwk, { alg: "ES256", kid: "test-key", use: "sig" });
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        Response.json(
          { keys: [jwk] },
          { headers: { "cache-control": "public, max-age=60" } },
        ),
      ),
    ),
  );

  const token = await new SignJWT({
    email: "owner@example.com",
    ...(options.commonName !== undefined && {
      common_name: options.commonName,
    }),
    ...(options.type !== undefined && { type: options.type }),
  })
    .setProtectedHeader({ alg: "ES256", kid: "test-key" })
    .setIssuer(options.issuer)
    .setAudience(options.audience ?? AUDIENCE)
    .setSubject(options.subject ?? "access-user-123")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
  return token;
}

function requestWithToken(token?: string) {
  return new Request("https://nyatinte.com/mcp", {
    headers: {
      Host: "nyatinte.com",
      ...(token && { "Cf-Access-Jwt-Assertion": token }),
    },
    method: "POST",
  });
}

test("Access JWT のないリクエストを拒否する", async () => {
  const result = await authenticateAccessRequest(requestWithToken(), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: "https://unit-test.cloudflareaccess.com",
  });

  expect(result).toEqual({
    ok: false,
    response: expect.any(Response),
  });
  if (result.ok) {
    throw new Error("expected an authentication failure");
  }
  expect(result.response.status).toBe(401);
  expect(result.response.headers.get("cache-control")).toBe("no-store");
});

test("設定された issuer と audience の署名済み Access JWT を受け付ける", async () => {
  const issuer = `https://valid-${crypto.randomUUID()}.cloudflareaccess.com`;
  const token = await signedToken({ issuer });

  const result = await authenticateAccessRequest(requestWithToken(token), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: issuer,
  });

  expect(result).toMatchObject({
    ok: true,
    auth: {
      clientId: "access-user-123",
      scopes: [],
      token,
    },
  });
});

test("subject が空で client ID を持つ署名済みサービストークンを受け付ける", async () => {
  const issuer = `https://service-${crypto.randomUUID()}.cloudflareaccess.com`;
  const token = await signedToken({
    commonName: "service-client.access",
    issuer,
    subject: "",
    type: "app",
  });
  const result = await authenticateAccessRequest(requestWithToken(token), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: issuer,
  });
  expect(result).toMatchObject({
    ok: true,
    auth: { clientId: "service-client.access", token },
  });
});

test.each([
  [undefined, "app"],
  ["", "app"],
  [123, "app"],
  ["service-client.access", "org"],
])(
  "有効な client ID と type を持たないサービストークンを拒否する",
  async (commonName, type) => {
    const issuer = `https://invalid-service-${crypto.randomUUID()}.cloudflareaccess.com`;
    const token = await signedToken({ commonName, issuer, subject: "", type });
    const result = await authenticateAccessRequest(requestWithToken(token), {
      ACCESS_AUDIENCE: AUDIENCE,
      ACCESS_TEAM_DOMAIN: issuer,
    });
    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("expected an authentication failure");
    }
    expect(result.response.status).toBe(401);
  },
);

test.each([
  ["issuer", { issuer: "https://wrong-issuer.cloudflareaccess.com" }],
  ["audience", { audience: "wrong-audience" }],
])("誤った %s のトークンを拒否する", async (_claim, wrongClaim) => {
  const teamDomain = `https://test-${crypto.randomUUID()}.cloudflareaccess.com`;
  const token = await signedToken({
    audience: AUDIENCE,
    issuer: teamDomain,
    ...wrongClaim,
  });

  const result = await authenticateAccessRequest(requestWithToken(token), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: teamDomain,
  });

  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("expected an authentication failure");
  }
  expect(result.response.status).toBe(401);
});

test("Access の設定が欠けているときは認証を通さない", async () => {
  const result = await authenticateAccessRequest(
    requestWithToken("not-a-jwt"),
    {},
  );

  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("expected an authentication failure");
  }
  expect(result.response.status).toBe(503);
});

test("認証前に信頼できないホストからのリクエストを拒否する", async () => {
  const request = new Request("https://attacker.example/mcp", {
    headers: { Origin: "https://attacker.example" },
    method: "POST",
  });

  const result = await handleMcpRequest(request, {});

  expect(result.status).toBe(403);
});

test("エンドポイントで Access の認証情報がないリクエストを拒否する", async () => {
  const result = await handleMcpRequest(requestWithToken(), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: "https://unit-test.cloudflareaccess.com",
  });

  expect(result.status).toBe(401);
});

test("Access 認証後に GitHub トークンを要求しない", async () => {
  const issuer = `https://database-${crypto.randomUUID()}.cloudflareaccess.com`;
  const token = await signedToken({ issuer });

  const result = await handleMcpRequest(requestWithToken(token), {
    ACCESS_AUDIENCE: AUDIENCE,
    ACCESS_TEAM_DOMAIN: issuer,
  });
  const body = await result.text();

  expect(result.status).not.toBe(401);
  expect(result.status).not.toBe(503);
  expect(body).not.toContain("GitHub");
});
