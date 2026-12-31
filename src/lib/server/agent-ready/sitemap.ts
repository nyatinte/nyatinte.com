import { favorites } from "../../favorites/favorites";
import { articles } from "../../log/articles";
import { works } from "../../works/works";
import { escapeXml } from "../../xml";
import { canonicalSiteUrl } from "./constants";

function urlEntry(pathname: string, lastmod: string) {
  const location = canonicalSiteUrl(pathname);
  return `  <url><loc>${escapeXml(location)}</loc><lastmod>${escapeXml(lastmod)}</lastmod></url>`;
}

function newestStamp() {
  const stamps = articles.map((article) => article.updated ?? article.date);
  stamps.sort();
  return stamps.at(-1) ?? new Date().toISOString().slice(0, 10);
}

export function buildSitemapXml(): string {
  const siteLastmod = newestStamp();
  const favoritesLastmod =
    favorites
      .map((favorite) => favorite.date)
      .sort()
      .at(-1) ?? siteLastmod;
  const worksLastmod =
    works
      .map((work) => work.date)
      .sort()
      .at(-1) ?? siteLastmod;
  const urls = [
    urlEntry("/", siteLastmod),
    urlEntry("/log", siteLastmod),
    urlEntry("/favorites", favoritesLastmod),
    urlEntry("/works", worksLastmod),
    ...favorites.map((favorite) =>
      urlEntry(`/favorites/${favorite.slug}`, favorite.date),
    ),
    ...works.map((work) => urlEntry(`/works/${work.slug}`, work.date)),
    ...articles.map((article) =>
      urlEntry(`/log/${article.slug}`, article.updated ?? article.date),
    ),
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
  ].join("\n");
}
