import type { StartMiddleware, StartRequestEvent } from "@solidjs/vite-plugin";
import { expect, test, vi } from "vite-plus/test";
import middleware from "./middleware";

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

const [, redirectAndNegotiate, , enrichPageHeaders] =
  middleware as Array<StartMiddleware>;

function eventFor(url: string, accept = "text/html"): StartRequestEvent {
  const request = new Request(url, { headers: { Accept: accept } });
  return { request } as StartRequestEvent;
}

async function pageResponse(event: StartRequestEvent) {
  return await enrichPageHeaders(event, async () => {
    const response = await redirectAndNegotiate(
      event,
      async () =>
        new Response("<html></html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
          status: 200,
        }),
    );
    return response;
  });
}

test("HTML responses use the production origin in the markdown Link header", async () => {
  const response = await enrichPageHeaders(
    eventFor("http://127.0.0.1:8787/"),
    async () =>
      new Response("<html></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
        status: 200,
      }),
  );

  expect(response.headers.get("link")).toContain("https://nyatinte.com/");
});

test("agent markdown for cua-computer-use drops component blocks but keeps html and prose", async () => {
  const response = await pageResponse(
    eventFor("http://127.0.0.1:8787/log/cua-computer-use", "text/markdown"),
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

test("agent markdown for stay-light-in-ai-era drops component blocks but keeps html and prose", async () => {
  const response = await pageResponse(
    eventFor("http://127.0.0.1:8787/log/stay-light-in-ai-era", "text/markdown"),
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

test("redirects former achievement paths before rendering", async () => {
  const response = await redirectAndNegotiate(
    eventFor("http://127.0.0.1:8787/done/old"),
    () => {
      throw new Error("next should not run");
    },
  );

  expect(response.status).toBe(301);
  expect(response.headers.get("location")).toBe("/log");
});

test("agent markdown keeps style inside markdown code blocks and drops top-level style", async () => {
  const response = await pageResponse(
    eventFor("http://127.0.0.1:8787/log/code-block-style", "text/markdown"),
  );
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(body).toContain("<style>\n  .inside-code { color: red; }\n</style>");
  expect(body).toContain(
    "    <style>\n      .inside-indented-code { color: green; }\n    </style>",
  );
  expect(body).not.toContain(".outside-code");
});
