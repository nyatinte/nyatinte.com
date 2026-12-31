import { articles } from "../../log/articles";
import { logDescription, logTitle } from "../../log/constants";
import { worksDescription } from "../../works/works";
import { canonicalSiteUrl, siteIdentity } from "./constants";
import { markdownLabel } from "./markdown";

export function buildLlmsTxt() {
  const lines = [
    `# ${siteIdentity.name}`,
    "",
    `> ${siteIdentity.description}`,
    "",
    "## Pages",
    "",
    `- [Home](${canonicalSiteUrl("/")}): ${siteIdentity.description}`,
    `- [${logTitle}](${canonicalSiteUrl("/log")}): ${logDescription}`,
    `- [作ったもの](${canonicalSiteUrl("/works")}): ${worksDescription}`,
    `- [Sitemap](${canonicalSiteUrl("/sitemap.xml")}): 公開 URL の一覧`,
    `- [RSS](${canonicalSiteUrl("/log/rss.xml")}): ログの更新フィード`,
    "",
  ];
  if (articles.length > 0) {
    lines.push("## Articles", "");
    for (const article of articles) {
      lines.push(
        `- [${markdownLabel(article.title)}](${canonicalSiteUrl(`/log/${article.slug}`)}): ${article.description}`,
      );
    }
    lines.push("");
  }
  return lines.join("\n");
}
