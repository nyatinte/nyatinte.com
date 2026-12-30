import type { RequestEvent } from "@sveltejs/kit";
import { expect, test, vi } from "vite-plus/test";
import { handle } from "./hooks.server";

const codeBlockArticle = vi.hoisted(() => {
  const body = [
    "コードブロックの例です。",
    "",
    "```html",
    "<style>",
    "  .inside-code { color: red; }",
    "</style>",
    "```",
    "",
    "インデントしたコードブロックの例です。",
    "",
    "    <style>",
    "      .inside-indented-code { color: green; }",
    "    </style>",
    "",
    "コードブロックの外の style は消えます。",
    "",
    "<style>",
    "  .outside-code { color: blue; }",
    "</style>",
  ].join("\n");
  return {
    body,
    date: "2026-01-01",
    description: "コードブロック内の style を保持する。",
    slug: "code-block-style",
    source: `---\ntitle: コードブロック内の style\ndescription: コードブロック内の style を保持する。\ndate: 2026-01-01\n---\n\n${body}`,
    title: "コードブロック内の style",
  };
});

vi.mock("./lib/log/articles", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./lib/log/articles")>();
  return {
    ...actual,
    getArticle: (slug: string) =>
      slug === codeBlockArticle.slug
        ? codeBlockArticle
        : actual.getArticle(slug),
  };
});

function eventFor(url: string, accept = "text/html"): RequestEvent {
  const request = new Request(url, { headers: { Accept: accept } });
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
    platform: undefined,
    request,
    route: { id: "/" as const },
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

test("HTML responses use the production origin in the markdown Link header", async () => {
  const response = await handle({
    event: eventFor("http://127.0.0.1:8787/"),
    resolve: async () =>
      new Response("<html></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
        status: 200,
      }),
  });

  expect(response.headers.get("link")).toContain("https://nyatinte.com/");
});

test("agent markdown for cua-computer-use drops svelte blocks but keeps html and prose", async () => {
  const response = await handle({
    event: eventFor(
      "http://127.0.0.1:8787/log/cua-computer-use",
      "text/markdown",
    ),
    resolve: () => {
      throw new Error("resolve should not run");
    },
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body.startsWith("# ")).toBe(true);
  expect(body).not.toContain("<style");
  expect(body).not.toContain("</style>");
  expect(body).not.toContain("<script");
  expect(body).not.toContain("</script>");
  expect(body).not.toContain("<XPostCard");
  expect(body).toContain(
    ':::figure{eyebrow=BEFORE title="デスクトップ操作の側面しか見えてなかった Cua" note="Codex Computer Use でよくないか？"}',
  );
  expect(body).toContain("https://x.com/trycua");
  expect(body).not.toContain("\n\n\n");
});

test("agent markdown for stay-light-in-ai-era drops svelte blocks but keeps html and prose", async () => {
  const response = await handle({
    event: eventFor(
      "http://127.0.0.1:8787/log/stay-light-in-ai-era",
      "text/markdown",
    ),
    resolve: () => {
      throw new Error("resolve should not run");
    },
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body.startsWith("# ")).toBe(true);
  expect(body).not.toContain("<style");
  expect(body).not.toContain("</style>");
  expect(body).not.toContain("<script");
  expect(body).not.toContain("</script>");
  expect(body).not.toContain("<XPostCard");
  expect(body).toContain(":::x-post");
  expect(body).toContain("Claude Code に Code Mode 来たんだ");
  expect(body).toContain(":::closing");
  expect(body).toContain("飛びつきます");
  expect(body).not.toContain('<div class="closing-message">');
  expect(body).toContain("AI をはじめとした技術の進化が");
  expect(body).not.toContain("\n\n\n");
});

test("HTML content-length matches the body after JSON-LD nonce injection", async () => {
  const html =
    '<html><head><script type="application/ld+json">{"@type":"Thing"}</script></head><body>日本語</body></html>';
  const response = await handle({
    event: eventFor("http://127.0.0.1:8787/"),
    resolve: async () =>
      new Response(html, {
        headers: {
          "content-length": String(new TextEncoder().encode(html).byteLength),
          "content-security-policy": "script-src 'self' 'nonce-abc';",
          "content-type": "text/html; charset=utf-8",
        },
        status: 200,
      }),
  });

  const body = await response.text();
  expect(body).toContain('<script type="application/ld+json" nonce="abc">');
  expect(response.headers.get("content-length")).toBe(
    String(new TextEncoder().encode(body).byteLength),
  );
});

test("redirects former achievement paths before rendering", async () => {
  const response = await handle({
    event: eventFor("http://127.0.0.1:8787/done/old"),
    resolve: () => {
      throw new Error("resolve should not run");
    },
  });

  expect(response.status).toBe(301);
  expect(response.headers.get("location")).toBe("/log");
});

test("does not redirect /donor before rendering", async () => {
  const response = await handle({
    event: eventFor("http://127.0.0.1:8787/donor"),
    resolve: async () =>
      new Response("<html><body>donor</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
        status: 200,
      }),
  });

  expect(response.status).toBe(200);
  expect(response.headers.get("location")).toBeNull();
});

test("agent markdown keeps style inside markdown code blocks and drops top-level style", async () => {
  const response = await handle({
    event: eventFor(
      "http://127.0.0.1:8787/log/code-block-style",
      "text/markdown",
    ),
    resolve: () => {
      throw new Error("resolve should not run");
    },
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(body).toContain("<style>\n  .inside-code { color: red; }\n</style>");
  expect(body).toContain(
    "    <style>\n      .inside-indented-code { color: green; }\n    </style>",
  );
  expect(body).not.toContain(".outside-code");
});

const pageCsp =
  "default-src 'self'; script-src 'self' 'nonce-abc'; object-src 'none'";

function htmlWithCsp() {
  return new Response("<html></html>", {
    headers: {
      "content-security-policy": pageCsp,
      "content-type": "text/html; charset=utf-8",
    },
    status: 200,
  });
}

test("/pogo HTML CSP adds wasm-unsafe-eval and keeps the nonce", async () => {
  const response = await handle({
    event: eventFor("http://127.0.0.1:8787/pogo"),
    resolve: async () => htmlWithCsp(),
  });

  const csp = response.headers.get("content-security-policy") ?? "";
  expect(csp).toContain("'wasm-unsafe-eval'");
  expect(csp).toContain("'nonce-abc'");
  expect(csp).toContain("script-src 'self' 'nonce-abc' 'wasm-unsafe-eval'");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
});

test("home and log HTML CSP stay without wasm-unsafe-eval", async () => {
  for (const path of ["/", "/log/stay-light-in-ai-era"]) {
    const response = await handle({
      event: eventFor(`http://127.0.0.1:8787${path}`),
      resolve: async () => htmlWithCsp(),
    });
    expect(response.headers.get("content-security-policy")).toBe(pageCsp);
  }
});
