import { expect, test, vi } from "vite-plus/test";
import { handleRequest } from "./lib/server/request-handler";
import {
  buildCspHeader,
  createCspNonce,
  stampInlineScriptNonces,
} from "./lib/server/csp";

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

const htmlHeaders = { "content-type": "text/html; charset=utf-8" };

function htmlResponse(body = "<html></html>", status = 200) {
  return new Response(body, { headers: htmlHeaders, status });
}

function requestFor(url: string, accept = "text/html", method = "GET") {
  return new Request(url, { headers: { Accept: accept }, method });
}

function renderHtml(body = "<html></html>", status = 200) {
  return () => Promise.resolve(htmlResponse(body, status));
}

function nonceFrom(response: Response) {
  const csp = response.headers.get("content-security-policy") ?? "";
  return csp.match(/'nonce-([^']+)'/u)?.[1] ?? "";
}

test("HTML レスポンスの markdown Link ヘッダには本番のオリジンを使う", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/"),
    renderHtml(),
  );

  expect(response.headers.get("link")).toContain("https://nyatinte.com/");
});

test("HTML レスポンスの CSP はリクエストごとに異なる nonce を作る", async () => {
  const first = await handleRequest(
    requestFor("http://127.0.0.1:8787/"),
    renderHtml(),
  );
  const second = await handleRequest(
    requestFor("http://127.0.0.1:8787/"),
    renderHtml(),
  );

  const firstNonce = nonceFrom(first);
  expect(firstNonce).not.toBe("");
  expect(nonceFrom(second)).not.toBe(firstNonce);
});

test("cua-computer-use の agent markdown は svelte ブロックを落とし、html と本文は残す", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/log/cua-computer-use", "text/markdown"),
    () => {
      throw new Error("render should not run");
    },
  );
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

test("stay-light-in-ai-era の agent markdown は svelte ブロックを落とし、html と本文は残す", async () => {
  const response = await handleRequest(
    requestFor(
      "http://127.0.0.1:8787/log/stay-light-in-ai-era",
      "text/markdown",
    ),
    () => {
      throw new Error("render should not run");
    },
  );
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

test("JSON-LD の nonce 注入後も HTML の content-length が本文と一致する", async () => {
  const html =
    '<html><head><script type="application/ld+json">{"@type":"Thing"}</script></head><body>日本語</body></html>';
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/"),
    () =>
      Promise.resolve(
        new Response(html, {
          headers: {
            ...htmlHeaders,
            "content-length": String(new TextEncoder().encode(html).byteLength),
          },
          status: 200,
        }),
      ),
  );

  const nonce = nonceFrom(response);
  const body = await response.text();
  expect(nonce).not.toBe("");
  expect(body).toContain(
    `<script type="application/ld+json" nonce="${nonce}">`,
  );
  expect(response.headers.get("content-length")).toBe(
    String(new TextEncoder().encode(body).byteLength),
  );
});

test("インラインスクリプトだけに nonce を付け、src 付きスクリプトには付けない", async () => {
  const html =
    '<html><head><script src="/_astro/app.js"></script><script>let a = 1;</script></head><body></body></html>';
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/"),
    renderHtml(html),
  );

  const nonce = nonceFrom(response);
  const body = await response.text();
  expect(body).toContain('<script src="/_astro/app.js"></script>');
  expect(body).toContain(`<script nonce="${nonce}">let a = 1;</script>`);
});

test("HEAD の HTML は本文を返さずヘッダーだけを返す", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/", "text/html", "HEAD"),
    renderHtml("<html><body>日本語</body></html>"),
  );

  expect(response.headers.get("vary")).toContain("Accept");
  expect(response.headers.get("link")).toContain("https://nyatinte.com/");
  expect(nonceFrom(response)).not.toBe("");
  expect(await response.text()).toBe("");
});

test("旧実績パスは描画前にリダイレクトする", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/done/old"),
    () => {
      throw new Error("render should not run");
    },
  );

  expect(response.status).toBe(301);
  expect(response.headers.get("location")).toBe("/log");
});

test("/donor は描画前にリダイレクトしない", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/donor"),
    renderHtml("<html><body>donor</body></html>"),
  );

  expect(response.status).toBe(200);
  expect(response.headers.get("location")).toBeNull();
});

test("agent markdown は markdown コードブロック内の style を残し、トップレベルの style を落とす", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/log/code-block-style", "text/markdown"),
    () => {
      throw new Error("render should not run");
    },
  );
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(body).toContain("<style>\n  .inside-code { color: red; }\n</style>");
  expect(body).toContain(
    "    <style>\n      .inside-indented-code { color: green; }\n    </style>",
  );
  expect(body).not.toContain(".outside-code");
});

test("/pogo の HTML CSP は wasm-unsafe-eval を追加し nonce を保つ", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/pogo"),
    renderHtml(),
  );

  const csp = response.headers.get("content-security-policy") ?? "";
  const nonce = nonceFrom(response);
  expect(csp).toContain(
    `script-src 'self' https://platform.twitter.com 'nonce-${nonce}' 'wasm-unsafe-eval'`,
  );
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
});

test("ホームとログの HTML CSP には wasm-unsafe-eval を付けない", async () => {
  for (const path of ["/", "/log/stay-light-in-ai-era"]) {
    const response = await handleRequest(
      requestFor(`http://127.0.0.1:8787${path}`),
      renderHtml(),
    );
    expect(response.headers.get("content-security-policy")).toBe(
      buildCspHeader(path, nonceFrom(response)),
    );
    expect(response.headers.get("content-security-policy")).not.toContain(
      "wasm-unsafe-eval",
    );
  }
});

test("HTML 以外のレスポンスには CSP と nonce を付けない", async () => {
  const response = await handleRequest(
    requestFor("http://127.0.0.1:8787/"),
    () =>
      Promise.resolve(
        new Response("hello", {
          headers: { "content-type": "text/plain; charset=utf-8" },
          status: 200,
        }),
      ),
  );

  expect(response.headers.get("content-security-policy")).toBeNull();
  expect(await response.text()).toBe("hello");
});

test("CSP のディレクティブ順と内容は固定である", () => {
  expect(buildCspHeader("/", "abc")).toBe(
    "default-src 'self'; frame-src 'self' https://platform.twitter.com; connect-src 'self'; font-src 'self' data:; img-src 'self' https: data:; object-src 'none'; script-src 'self' https://platform.twitter.com 'nonce-abc'; style-src 'self'; style-src-attr 'unsafe-inline'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  );
});

test("既存の nonce 属性は新しい nonce に置き換える", () => {
  expect(stampInlineScriptNonces('<script nonce="old">x</script>', "new")).toBe(
    '<script nonce="new">x</script>',
  );
});

test("nonce は base64 の 16 バイト乱数である", () => {
  expect(createCspNonce()).toHaveLength(24);
});
