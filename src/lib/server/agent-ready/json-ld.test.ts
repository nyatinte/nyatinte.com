import { expect, test } from "vite-plus/test";
import { getArticle } from "../../log/articles";
import { siteIdentity } from "./constants";
import { createArticleJsonLd, createHomeJsonLd } from "./json-ld";

test("ホームの JSON-LD は Person と WebSite でサイトの meta description を再利用する", () => {
  const graphs = createHomeJsonLd();
  const person = graphs.find((graph) => graph["@type"] === "Person");
  const website = graphs.find((graph) => graph["@type"] === "WebSite");
  expect(person?.description).toBe(siteIdentity.description);
  expect(website?.description).toBe(siteIdentity.description);
});

test("記事の JSON-LD は frontmatter の title と date を使う", () => {
  const article = getArticle("cua-computer-use");
  expect(article).toBeDefined();
  if (!article) {
    return;
  }
  const [graph] = createArticleJsonLd(article);
  expect(graph["@type"]).toBe("BlogPosting");
  expect(graph.headline).toBe(article.title);
  expect(graph.datePublished).toBe(article.date);
  expect(graph.url).toBe("https://nyatinte.com/log/cua-computer-use");
});
