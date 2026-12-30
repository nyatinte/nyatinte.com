import { expect, test } from "vite-plus/test";
import { canonicalSiteUrl } from "./constants";
import { renderAgentMarkdown } from "./markdown";

test("ホームページの markdown を描画する", () => {
  const rendered = renderAgentMarkdown({ canonicalPath: "/", kind: "home" });
  expect(rendered.status).toBe(200);
  expect(rendered.body).toContain("# nyatinte");
  expect(rendered.body).toContain(`[ログ](${canonicalSiteUrl("/log")})`);
});

test("存在しないページは 404 ステータスで markdown を描画する", () => {
  const rendered = renderAgentMarkdown({
    canonicalPath: "/missing",
    kind: "not-found",
  });
  expect(rendered.status).toBe(404);
  expect(rendered.body).toContain("ページが見つかりません");
});

test("存在しない記事は 404 ステータスで markdown を描画する", () => {
  const rendered = renderAgentMarkdown({
    canonicalPath: "/log/missing",
    kind: "log-detail",
    slug: "missing",
  });
  expect(rendered.status).toBe(404);
  expect(rendered.body).toContain("記事が見つかりません");
});

test("サンプル記事を markdown として描画する", () => {
  const rendered = renderAgentMarkdown({
    canonicalPath: "/log/template",
    kind: "log-detail",
    slug: "template",
  });
  expect(rendered.status).toBe(200);
  expect(rendered.body).toContain("# わからなかったことを調べて書く");
  expect(rendered.body).toContain(`[ログへ](${canonicalSiteUrl("/log")})`);
});
