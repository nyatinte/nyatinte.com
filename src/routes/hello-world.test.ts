import { expect, test } from "vite-plus/test";
import { logDescription } from "../lib/log/constants";
import {
  canonicalSiteUrl,
  siteIdentity,
} from "../lib/server/agent-ready/constants";

const targetUrl =
  import.meta.env.VITE_HELLO_WORLD_URL ?? "http://127.0.0.1:8787";
const canonicalPattern = /<link href="([^"]+)" rel="canonical"/;
const ogImagePattern = /<meta content="([^"]+)" property="og:image"/;
const latinFontPattern =
  /href="([^"]+mplus1p-(?:regular|bold)-latin\.[^"]+\.woff2)"/gu;
const cspScriptSourcePattern = /(?:^|;)\s*script-src\s+([^;]+)/;
const cspNoncePattern = /'nonce-([^']+)'/;
const scriptTagPattern = /<script\b[^>]*>/gu;
const scriptSrcAttributePattern = /\ssrc\s*=/u;
const scriptNoncePattern = /\snonce="([^"]+)"/u;
const varyAcceptPattern = /accept/i;
const jsonLdScriptBodyPattern =
  /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
const publishedArticleSlugPattern =
  /<loc>https:\/\/nyatinte\.com\/log\/([a-z0-9-]+)<\/loc>/u;
const metaDescriptionPattern =
  /<meta content="([^"]*)" name="description"\s*\/?>/u;
const ogImageAltPattern =
  /<meta content="([^"]*)" property="og:image:alt"\s*\/?>/u;
const twitterImageAltPattern =
  /<meta content="([^"]*)" name="twitter:image:alt"\s*\/?>/u;
const markdownAlternateHrefPattern =
  /<([^>]+)>;\s*rel="alternate";\s*type="text\/markdown"/;
const rssAutodiscoveryLinkPattern =
  /<link [^>]*href="https:\/\/nyatinte\.com\/log\/rss\.xml"[^>]*>/u;

function expectMarkdownAlternatePath(link: string | null, pathname: string) {
  expect(link).toContain('rel="alternate"');
  expect(link).toContain('type="text/markdown"');
  const href = link?.match(markdownAlternateHrefPattern)?.[1];
  expect(href).toBeDefined();
  const parsed = new URL(href ?? "");
  expect(parsed.pathname).toBe(pathname);
  const allowedHosts = new Set(["nyatinte.com", new URL(targetUrl).hostname]);
  expect(allowedHosts.has(parsed.hostname)).toBe(true);
}

function nonceFrom(response: Response): string {
  const csp = response.headers.get("content-security-policy");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  const scriptSource = csp?.match(cspScriptSourcePattern)?.[1];
  expect(scriptSource).toContain("'self'");
  expect(scriptSource).not.toContain("'unsafe-inline'");
  const nonce = scriptSource?.match(cspNoncePattern)?.[1];
  expect(nonce).toBeTruthy();
  return nonce ?? "";
}

function jsonLdGraphs(body: string) {
  return [...body.matchAll(jsonLdScriptBodyPattern)].map((match) =>
    JSON.parse(match[1] ?? ""),
  );
}

async function publishedArticleSlug() {
  const body = await fetch(new URL("/sitemap.xml", targetUrl)).then(
    (response) => response.text(),
  );
  return body.match(publishedArticleSlugPattern)?.[1] ?? null;
}

test("GET / は絶対 URL の canonical を持つホームページを返す", async () => {
  const response = await fetch(new URL("/", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/html");
  expect(body).toContain('<html lang="ja">');
  const canonical = body.match(canonicalPattern)?.[1];
  expect(canonical).toBeDefined();
  const canonicalUrl = new URL(canonical ?? "");
  expect(canonicalUrl.hostname).toBe("nyatinte.com");
  expect(canonicalUrl.pathname).toBe("/");
  if (new URL(targetUrl).protocol === "https:") {
    expect(canonicalUrl.href).toBe(new URL("/", targetUrl).href);
  }
});

test("ビルド済み Worker は Vite DevTools を配信しない", async () => {
  const response = await fetch(new URL("/", targetUrl));
  expect(response.status).toBe(200);
  const body = await response.text();
  expect(body).not.toContain("/__devtools/embedded.js");

  for (const path of ["/__devtools/", "/__devtools/embedded.js"]) {
    const response = await fetch(new URL(path, targetUrl));
    expect(response.status, path).toBe(404);
  }
});

test("記事と同じ場所の OGP 画像をビルド済み Worker が配信する", async () => {
  const page = await fetch(new URL("/log/cua-computer-use", targetUrl));
  expect(page.status).toBe(200);
  const imageUrl = (await page.text()).match(ogImagePattern)?.[1];
  expect(imageUrl).toBeDefined();
  const image = new URL(imageUrl ?? "");
  expect(image.hostname).toBe("nyatinte.com");
  const response = await fetch(new URL(image.pathname, targetUrl));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/jpeg");
});

test("GET / はすべてのインラインスクリプトに新しい CSP nonce を付ける", async () => {
  const firstResponse = await fetch(new URL("/", targetUrl));
  const firstBody = await firstResponse.text();
  const secondResponse = await fetch(new URL("/", targetUrl));
  const secondBody = await secondResponse.text();

  expect(firstResponse.status).toBe(200);
  expect(secondResponse.status).toBe(200);
  const firstNonce = nonceFrom(firstResponse);
  const secondNonce = nonceFrom(secondResponse);
  expect(secondNonce).not.toBe(firstNonce);

  for (const [body, nonce] of [
    [firstBody, firstNonce],
    [secondBody, secondNonce],
  ]) {
    const inlineScripts = (body.match(scriptTagPattern) ?? []).filter(
      (tag) => !scriptSrcAttributePattern.test(tag),
    );
    expect(inlineScripts.length).toBeGreaterThan(0);
    for (const tag of inlineScripts) {
      expect(tag.match(scriptNoncePattern)?.[1]).toBe(nonce);
    }
  }
});

test("/pogo の CSP だけが wasm-unsafe-eval を許可する", async () => {
  const pages = await Promise.all(
    ["/", "/log/stay-light-in-ai-era", "/pogo"].map(async (pathname) => {
      const response = await fetch(new URL(pathname, targetUrl));
      expect(response.status).toBe(200);
      const csp = response.headers.get("content-security-policy") ?? "";
      const scriptSource = csp.match(cspScriptSourcePattern)?.[1] ?? "";
      return { csp, pathname, scriptSource };
    }),
  );

  for (const page of pages) {
    expect(page.scriptSource).toContain("'self'");
    expect(page.scriptSource).toMatch(cspNoncePattern);
    if (page.pathname === "/pogo") {
      expect(page.scriptSource).toContain("'wasm-unsafe-eval'");
    } else {
      expect(page.scriptSource).not.toContain("'wasm-unsafe-eval'");
    }
  }
});

test("ホームはセルフホストの immutable な Latin フォントをプリロードする", async () => {
  const page = await fetch(new URL("/", targetUrl));
  const fonts = [...(await page.text()).matchAll(latinFontPattern)];
  expect(fonts).toHaveLength(2);
  const responses = await Promise.all(
    fonts.map(([, path]) => fetch(new URL(path, targetUrl))),
  );
  for (const response of responses) {
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("font/woff2");
    expect(response.headers.get("cache-control")).toContain("immutable");
  }
});

test("HTML ページは markdown の alternate と Vary: Accept を返す", async () => {
  const response = await fetch(new URL("/", targetUrl));
  expect(response.status).toBe(200);
  expect(response.headers.get("vary")).toMatch(varyAcceptPattern);
  expectMarkdownAlternatePath(response.headers.get("link"), "/");
});

test("Accept が text/markdown を優先するとき GET / は markdown を返す", async () => {
  const response = await fetch(new URL("/", targetUrl), {
    headers: { Accept: "text/markdown" },
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(response.headers.get("vary")).toMatch(varyAcceptPattern);
  expect(body).toContain("# nyatinte");
});

test("Accept の q-value が text/markdown より高ければ HTML を優先する", async () => {
  const response = await fetch(new URL("/", targetUrl), {
    headers: { Accept: "text/html, text/markdown;q=0.1" },
  });

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/html");
  expect(response.headers.get("vary")).toMatch(varyAcceptPattern);
});

test("HEAD / は markdown を交渉し agent-ready のヘッダを保つ", async () => {
  const response = await fetch(new URL("/", targetUrl), {
    headers: { Accept: "text/markdown" },
    method: "HEAD",
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(response.headers.get("vary")).toMatch(varyAcceptPattern);
  expect(body).toBe("");
});

test("HEAD / は HTML の Vary と Link を保つ", async () => {
  const response = await fetch(new URL("/", targetUrl), { method: "HEAD" });

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/html");
  expect(response.headers.get("vary")).toMatch(varyAcceptPattern);
  expectMarkdownAlternatePath(response.headers.get("link"), "/");
});

test("存在しないページは markdown を要求されると HTTP 404 の markdown を返す", async () => {
  const response = await fetch(new URL("/definitely-missing", targetUrl), {
    headers: { Accept: "text/markdown" },
  });
  const body = await response.text();

  expect(response.status).toBe(404);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body).toContain("ページが見つかりません");
});

test("存在しない記事のスラッグは 404 の markdown を返す", async () => {
  const response = await fetch(new URL("/log/not-a-real-slug", targetUrl), {
    headers: { Accept: "text/markdown" },
  });
  const body = await response.text();

  expect(response.status).toBe(404);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body).toContain("記事が見つかりません");
});

test("旧実績の URL はログへリダイレクトする", async () => {
  const responses = await Promise.all(
    ["/done", "/done/old-record"].map((path) =>
      fetch(new URL(path, targetUrl), { redirect: "manual" }),
    ),
  );
  for (const response of responses) {
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("/log");
  }
});

test("GET /sitemap.xml は主要な URL を列挙する", async () => {
  const response = await fetch(new URL("/sitemap.xml", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/xml");
  expect(body).toContain("<urlset");
  expect(body).toContain("/log</loc>");
  expect(body).toContain("/log/cua-computer-use</loc>");
  expect(body).toContain("/works</loc>");
  expect(body).toContain("/works/ccexp</loc>");
  expect(body).not.toContain("/done</loc>");
  expect(body).toContain("<lastmod>");
});

test("GET /log/rss.xml は記事を列挙する", async () => {
  const response = await fetch(new URL("/log/rss.xml", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/rss+xml");
  expect(body).toContain("<rss");
  expect(body).toContain(logDescription);
  expect(body).toContain("/log/cua-computer-use");
});

test("ログの 1 ページ目は /log に正規化する", async () => {
  const response = await fetch(new URL("/log?page=1", targetUrl), {
    redirect: "manual",
  });

  expect(response.status).toBe(301);
  expect(response.headers.get("location")).toBe("/log");
});

test("ログの 1 ページ目はリダイレクト時に他のクエリパラメータを保つ", async () => {
  const response = await fetch(new URL("/log?page=1&q=test", targetUrl), {
    redirect: "manual",
  });

  expect(response.status).toBe(301);
  expect(response.headers.get("location")).toBe("/log?q=test");
});

test.each(["0", "-1", "1.5", "abc", "999"])(
  "不正なログページ %s は 404 を返す",
  async (page) => {
    const response = await fetch(
      new URL(`/log?page=${encodeURIComponent(page)}`, targetUrl),
    );
    const body = await response.text();

    expect(response.status).toBe(404);
    expect(body).toContain("ページが見つかりません");
  },
);

test("ログ一覧は markdown でもすべての記事を返す", async () => {
  const response = await fetch(new URL("/log", targetUrl), {
    headers: { Accept: "text/markdown" },
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body).toContain(canonicalSiteUrl("/log/cua-computer-use"));
});

test("robots.txt はサイトマップとコンテンツシグナルを示す", async () => {
  const response = await fetch(new URL("/robots.txt", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(body).toContain("Sitemap: https://nyatinte.com/sitemap.xml");
  expect(body).toContain("# LLMs: https://nyatinte.com/llms.txt");
  expect(body).toContain(
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
  );
  expect(body.indexOf("Content-Signal")).toBeGreaterThan(
    body.indexOf("User-agent"),
  );
});

test("GET /llms.txt は主要ページへのリンク付きの markdown を返す", async () => {
  const response = await fetch(new URL("/llms.txt", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body.startsWith(`# ${siteIdentity.name}`)).toBe(true);
  expect(body).toContain(`> ${siteIdentity.description}`);
  expect(body).toContain(`(${canonicalSiteUrl("/")})`);
  expect(body).toContain(`(${canonicalSiteUrl("/log")})`);
  expect(body).toContain(`(${canonicalSiteUrl("/works")})`);
  expect(body).toContain(`(${canonicalSiteUrl("/log/cua-computer-use")})`);
  expect(body).toContain(`(${canonicalSiteUrl("/log/rss.xml")})`);
  expect(body).toContain(`(${canonicalSiteUrl("/sitemap.xml")})`);
});

test("Accept: text/markdown は /llms.txt を経由せず / で markdown を交渉する", async () => {
  const response = await fetch(new URL("/", targetUrl), {
    headers: { Accept: "text/markdown" },
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(await response.text()).toContain("# nyatinte");
});

test("ホームページの JSON-LD は Person と WebSite のグラフとして解釈できる", async () => {
  const body = await fetch(new URL("/", targetUrl)).then((response) =>
    response.text(),
  );
  const types = jsonLdGraphs(body).map((graph) => graph["@type"]);
  expect(types).toContain("Person");
  expect(types).toContain("WebSite");
});

test("ホームの JSON-LD の description は meta description と一致する", async () => {
  const body = await fetch(new URL("/", targetUrl)).then((response) =>
    response.text(),
  );
  const metaDescription = body.match(metaDescriptionPattern)?.[1];
  expect(metaDescription).toBe(siteIdentity.description);
  const graphs = jsonLdGraphs(body);
  const person = graphs.find((graph) => graph["@type"] === "Person");
  const website = graphs.find((graph) => graph["@type"] === "WebSite");
  expect(person?.description).toBe(metaDescription);
  expect(website?.description).toBe(metaDescription);
});

test("公開記事ページは BlogPosting の JSON-LD を出す", async () => {
  const slug = await publishedArticleSlug();
  expect(slug).toBeTruthy();
  const body = await fetch(new URL(`/log/${slug}`, targetUrl)).then(
    (response) => response.text(),
  );
  const graphs = jsonLdGraphs(body);
  expect(graphs.some((graph) => graph["@type"] === "BlogPosting")).toBe(true);
  expect(body).toContain("Markdown をコピー");
  expect(body).toContain(`view-transition-name: log-title-${slug}`);
  expect(body).toContain('type="application/rss+xml"');
  expect(body).toContain('href="https://nyatinte.com/log/rss.xml"');
});

test("公開記事ページは markdown を要求されると markdown を返す", async () => {
  const slug = await publishedArticleSlug();
  expect(slug).toBeTruthy();
  const response = await fetch(new URL(`/log/${slug}`, targetUrl), {
    headers: { Accept: "text/markdown" },
  });
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(body.startsWith("# ")).toBe(true);
});

test("記事の markdown レスポンスは svelte ブロックを省き、html と本文は残す", async () => {
  const cases = [
    {
      html: ':::figure{eyebrow=BEFORE title="デスクトップ操作の側面しか見えてなかった Cua" note="Codex Computer Use でよくないか？"}',
      prose: "https://x.com/trycua",
      slug: "cua-computer-use",
    },
    {
      html: ":::closing",
      prose: "AI をはじめとした技術の進化が",
      slug: "stay-light-in-ai-era",
    },
  ];

  const results = await Promise.all(
    cases.map(async ({ html, prose, slug }) => {
      const response = await fetch(new URL(`/log/${slug}`, targetUrl), {
        headers: { Accept: "text/markdown" },
      });
      return {
        body: await response.text(),
        contentType: response.headers.get("content-type"),
        html,
        prose,
        status: response.status,
      };
    }),
  );

  for (const { body, contentType, html, prose, status } of results) {
    expect(status).toBe(200);
    expect(contentType).toContain("text/markdown");
    expect(body.startsWith("# ")).toBe(true);
    expect(body).not.toContain("<style");
    expect(body).not.toContain("<script");
    expect(body).not.toContain("<XPostCard");
    expect(body).toContain(html);
    expect(body).toContain(prose);
  }
});

test("ホームとログは 1200 × 630 の OGP 画像を共有する", async () => {
  const home = await fetch(new URL("/", targetUrl));
  const log = await fetch(new URL("/log", targetUrl));
  const homeBody = await home.text();
  const logBody = await log.text();
  const homeImage = homeBody.match(ogImagePattern)?.[1];
  const logImage = logBody.match(ogImagePattern)?.[1];
  expect(logBody).toContain('role="list"');
  expect(logBody).toContain('type="application/rss+xml"');
  expect(logBody).toContain('href="https://nyatinte.com/log/rss.xml"');
  expect(homeImage).toBeDefined();
  expect(logImage).toBe(homeImage);

  const imageUrl = new URL(homeImage ?? "");
  expect(imageUrl.origin).toBe(
    new URL(homeBody.match(canonicalPattern)?.[1] ?? "").origin,
  );
  const response = await fetch(new URL(imageUrl.pathname, targetUrl));
  const image = new DataView(await response.arrayBuffer());

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  expect(image.getUint32(0)).toBe(0x89_50_4e_47);
  expect(image.getUint32(16)).toBe(1200);
  expect(image.getUint32(20)).toBe(630);
});

test("公開ページに X のカード用タグが揃っている", async () => {
  const slug = await publishedArticleSlug();
  expect(slug).toBeTruthy();
  const bodies = await Promise.all(
    ["/", "/log", `/log/${slug}`].map(async (path) => {
      const response = await fetch(new URL(path, targetUrl));
      expect(response.status, path).toBe(200);
      return [path, await response.text()] as const;
    }),
  );
  for (const [path, body] of bodies) {
    for (const name of [
      "twitter:card",
      "twitter:site",
      "twitter:title",
      "twitter:description",
      "twitter:image",
      "twitter:image:alt",
    ]) {
      expect(body, `${path}: ${name}`).toContain(`name="${name}"`);
    }
    const alt = body.match(twitterImageAltPattern)?.[1];
    expect(alt, `${path}: twitter:image:alt content`).toBeTruthy();
    expect(body.match(ogImageAltPattern)?.[1], `${path}: og:image:alt`).toBe(
      alt,
    );
  }
});

test("ホームは独自のタイトルで X のカードと RSS 自動検出を出す", async () => {
  const body = await fetch(new URL("/", targetUrl)).then((response) =>
    response.text(),
  );

  expect(body).toContain("<title>nyatinte</title>");
  expect(body).toContain('content="nyatinte.com" property="og:title"');
  expect(body).toContain('content="nyatinte.com" name="twitter:title"');
  expect(body).toContain('property="og:image:alt"');
  expect(body).toContain('name="twitter:image:alt"');
  expect(body).toContain(
    '<link href="https://nyatinte.com/log/rss.xml" rel="alternate" title="ログ" type="application/rss+xml"',
  );
});

test("公開ページは RSS フィードを自動検出用に示す", async () => {
  const slug = await publishedArticleSlug();
  expect(slug).toBeTruthy();
  const bodies = await Promise.all(
    ["/", "/log", `/log/${slug}`].map(async (path) => {
      const response = await fetch(new URL(path, targetUrl));
      return [path, await response.text()] as const;
    }),
  );
  for (const [path, body] of bodies) {
    const [link] = body.match(rssAutodiscoveryLinkPattern) ?? [];
    expect(link, path).toBeDefined();
    expect(link, path).toContain('rel="alternate"');
    expect(link, path).toContain('type="application/rss+xml"');
    expect(link, path).toContain('title="ログ"');
    expect(body.match(/rel="alternate"/gu), path).toHaveLength(1);
  }
});

test("404 の HTML には RSS の自動検出 link を出さない", async () => {
  const bodies = await Promise.all(
    ["/definitely-missing", "/log/not-a-real-slug"].map(async (path) => {
      const response = await fetch(new URL(path, targetUrl), {
        headers: { Accept: "text/html" },
      });
      return [path, response, await response.text()] as const;
    }),
  );
  for (const [path, response, body] of bodies) {
    expect(response.status, path).toBe(404);
    expect(response.headers.get("content-type"), path).toContain("text/html");
    expect(body, path).not.toMatch(rssAutodiscoveryLinkPattern);
    expect(body, path).not.toContain('type="application/rss+xml"');
  }
});

test("GET /log/rss.xml は購読に必要な要素を返す", async () => {
  const body = await fetch(new URL("/log/rss.xml", targetUrl)).then(
    (response) => response.text(),
  );

  expect(body).toContain('xmlns:atom="http://www.w3.org/2005/Atom"');
  expect(body).toContain(
    '<atom:link href="https://nyatinte.com/log/rss.xml" rel="self" type="application/rss+xml" />',
  );
  expect(body).toContain("<language>ja</language>");
  expect(body).toContain("<lastBuildDate>");
  expect(body).toContain('<guid isPermaLink="true">');
});

test("HEAD /log/rss.xml はヘッダーだけを返す", async () => {
  const response = await fetch(new URL("/log/rss.xml", targetUrl), {
    method: "HEAD",
  });

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/rss+xml");
  expect(await response.text()).toBe("");
});

test("ビルド済み Worker は ZBSearch のバイナリインデックスを配信する", async () => {
  const response = await fetch(new URL("/zbsearch/index.zbsb", targetUrl));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain(
    "application/octet-stream",
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(1000);
});

test("ログ一覧は検索クエリがあっても /log に正規化する", async () => {
  const paths = ["/log?q=Cua", `/log?q=${encodeURIComponent("存在しない語")}`];
  for (const path of paths) {
    const response = await fetch(new URL(path, targetUrl));
    const body = await response.text();
    expect(response.status, path).toBe(200);
    expect(body.match(canonicalPattern)?.[1]).toBe("https://nyatinte.com/log");
  }
});

test("GET /slides とデッキが 200、存在しないデッキが 404 を返す", async () => {
  const list = await fetch(new URL("/slides", targetUrl));
  expect(list.status).toBe(200);
  const listBody = await list.text();
  expect(listBody).toContain("/slides/ai-shopping-kentei");
  expect(listBody).toContain("きなこログイン入門");
  expect(listBody).toContain("/slides/llm-type-safe-tips");

  const deck = await fetch(new URL("/slides/ai-shopping-kentei", targetUrl));
  expect(deck.status).toBe(200);
  const deckBody = await deck.text();
  expect(deckBody).toContain('class="slide-viewer"');
  expect(deckBody).toContain('data-layout="title"');
  expect(deckBody).not.toContain("ページの先頭へ戻る");

  for (const path of ["/slides/nope"]) {
    const missing = await fetch(new URL(path, targetUrl));
    expect(missing.status, path).toBe(404);
  }
});

test("スライド一覧と各デッキに OGP サムネイルを出す", async () => {
  const paths = [
    "/slides",
    "/slides/ai-shopping-kentei",
    "/slides/pogostuck",
    "/slides/llm-type-safe-tips",
  ];
  for (const path of paths) {
    const body = await fetch(new URL(path, targetUrl)).then((response) =>
      response.text(),
    );
    expect(body, path).toContain('property="og:title"');
    expect(body, path).toContain('property="og:description"');
    expect(body, path).toContain('property="og:image"');
    expect(body, path).toContain('name="twitter:card"');
    expect(body, path).toContain('content="summary_large_image"');
    expect(body, path).toContain('name="twitter:image"');
  }

  for (const deck of [
    "ai-shopping-kentei",
    "pogostuck",
    "llm-type-safe-tips",
  ]) {
    const body = await fetch(new URL(`/slides/${deck}`, targetUrl)).then(
      (response) => response.text(),
    );
    const imageUrl = new URL(body.match(ogImagePattern)?.[1] ?? "");
    expect(imageUrl.pathname, deck).toBe(`/slides/${deck}/og.png`);
    const response = await fetch(new URL(imageUrl.pathname, targetUrl));
    const image = new DataView(await response.arrayBuffer());
    expect(response.status, deck).toBe(200);
    expect(response.headers.get("content-type"), deck).toContain("image/png");
    expect(image.getUint32(0), deck).toBe(0x89_50_4e_47);
    expect(image.getUint32(16), deck).toBe(1200);
    expect(image.getUint32(20), deck).toBe(630);
  }
});

test("/pogo は専用の 1200 × 630 OGP 画像を出す", async () => {
  const body = await fetch(new URL("/pogo", targetUrl)).then((response) =>
    response.text(),
  );
  const imageUrl = new URL(body.match(ogImagePattern)?.[1] ?? "");
  expect(imageUrl.pathname).toBe("/pogo/og.png");
  const response = await fetch(new URL(imageUrl.pathname, targetUrl));
  const image = new DataView(await response.arrayBuffer());
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  expect(image.getUint32(0)).toBe(0x89_50_4e_47);
  expect(image.getUint32(16)).toBe(1200);
  expect(image.getUint32(20)).toBe(630);
});

test("GET /works は作ったものの一覧を返す", async () => {
  const response = await fetch(new URL("/works", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(body).toContain("作ったもの");
  expect(body).toContain("nyatinte.com");
  expect(body).toContain("screamshot");
  expect(body).toContain("よすぎて叫ぶ");
  expect(body).toContain("Waddly");
  expect(body).toContain("アーカイブ");
  expect(body).not.toContain("なんでもEAT");
});

test("GET /works/ccexp は仕様項目を出して詳細を返す", async () => {
  const response = await fetch(new URL("/works/ccexp", targetUrl));
  const body = await response.text();

  expect(response.status).toBe(200);
  expect(body).toContain("アーカイブ");
  expect(body).toContain("TypeScript");
  expect(body).toContain("React Ink");
  expect(body).toContain("Node.js");
  expect(body).toContain("270");
});

test("GET /works の詳細ページは作品ごとの情報を返す", async () => {
  const [screamshot, waddly, pogo] = await Promise.all(
    ["/works/screamshot", "/works/waddly", "/works/pogo"].map(async (path) => {
      const response = await fetch(new URL(path, targetUrl));
      expect(response.status, path).toBe(200);
      return await response.text();
    }),
  );

  expect(screamshot).toContain("よすぎて叫ぶ");
  expect(screamshot).toContain("Anomaly");
  expect(screamshot).toContain("X のポスト");
  expect(waddly).toContain("ワドリー");
  expect(pogo).toContain("ポゴで遊ぼう");
  expect(pogo).toContain("/slides/pogostuck");
});

test("フッターは RSS とコピーライトだけを出し、ヘッダーのナビを繰り返さない", async () => {
  const response = await fetch(new URL("/log", targetUrl));
  const body = await response.text();
  const footer = body.match(/<footer[\s\S]*?<\/footer>/u)?.[0] ?? "";

  expect(footer).toContain('href="/log/rss.xml"');
  expect(footer).toContain("© nyatinte");
  expect(footer).not.toMatch(/href="\/(?:log|works|favorites)"/u);
  expect(footer).not.toMatch(/href="https:\/\/(?:github\.com|x\.com)\//u);
});

test("GET /works/nandemo-eat は 404 を返す", async () => {
  const response = await fetch(new URL("/works/nandemo-eat", targetUrl));

  expect(response.status).toBe(404);
});

test("GET /works と /works/ccexp は Accept: text/markdown でも HTML を返す", async () => {
  for (const path of ["/works", "/works/ccexp"]) {
    const response = await fetch(new URL(path, targetUrl), {
      headers: { Accept: "text/markdown" },
    });
    expect(response.status, path).toBe(200);
    expect(response.headers.get("content-type"), path).toContain("text/html");
  }
});
