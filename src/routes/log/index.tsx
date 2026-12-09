import { useLocation } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { createMemo, For, lazy, Show } from "solid-js";
import { JsonLd } from "../../lib/components/json-ld";
import { LogArticleTitle } from "../../lib/components/log-article-title";
import { LogSearch } from "../../lib/components/log-search";
import { PageMeta } from "../../lib/components/page-meta";
import { Pagination } from "../../lib/components/pagination";
import { RssLink } from "../../lib/components/rss-link";
import type { ArticleSummary } from "../../lib/log/article-data";
import { logDescription, logTitle } from "../../lib/log/constants";
import { formatLogDate } from "../../lib/log/format-date";
import { resolveArticleImage } from "../../lib/log/og-image";
import {
  logPageCount,
  logPageHref,
  logPageTitle,
  paginateArticles,
  parseLogPageParam,
} from "../../lib/log/pagination";
import { getArticleSummaries } from "../../lib/log/queries";
import {
  articleDateTransitionName,
  articleTransitionName,
} from "../../lib/log/view-transition";
import { canonicalSiteUrl } from "../../lib/server/agent-ready/constants";
import { createLogJsonLd } from "../../lib/server/agent-ready/json-ld";
import { resolvePageOgImage } from "../../lib/server/og-image";
import "./index.css";

const LogErrorPage = lazy(() => import("../../lib/components/error-page"), {
  export: "ErrorPage",
});

export const route = {
  preload: () => getArticleSummaries(),
};

function LogNotFound() {
  httpStatus(404);
  return <LogErrorPage code="NOT_FOUND" message="ページが見つかりません。" />;
}

function ArticleList(props: { articles: Array<ArticleSummary> }) {
  return (
    <ol role="list">
      <For each={props.articles}>
        {(article) => (
          <li>
            <time
              datetime={article.date}
              style={{
                "view-transition-name": articleDateTransitionName(article.slug),
              }}
            >
              {formatLogDate(article.date)}
            </time>
            <LogArticleTitle
              href={`/log/${article.slug}`}
              title={article.title}
              transitionName={articleTransitionName(article.slug)}
            />
            <p>{article.description}</p>
          </li>
        )}
      </For>
    </ol>
  );
}

export default function LogPage() {
  const location = useLocation();
  const parsedPage = createMemo(() =>
    parseLogPageParam(new URLSearchParams(location.search).get("page")),
  );
  const currentPage = createMemo(() => {
    const parsed = parsedPage();
    return parsed.kind === "page" ? parsed.page : 1;
  });
  const searching = createMemo(
    () => (new URLSearchParams(location.search).get("q") ?? "").trim() !== "",
  );
  const summaries = createMemo(() => getArticleSummaries());
  const totalPages = createMemo(() => logPageCount(summaries().length));
  const notFound = createMemo(
    () => parsedPage().kind === "invalid" || currentPage() > totalPages(),
  );
  const pageArticles = createMemo(() =>
    paginateArticles(summaries(), currentPage()),
  );

  return (
    <Show when={summaries()}>
      <Show fallback={<LogNotFound />} when={!notFound()}>
        <JsonLd graphs={createLogJsonLd()} />
        <PageMeta
          canonicalUrl={canonicalSiteUrl(logPageHref(currentPage()))}
          description={logDescription}
          image={resolveArticleImage({ sharedUrl: resolvePageOgImage() })}
          title={logPageTitle(currentPage())}
        />
        <main class="log-index">
          <h1>{logTitle}</h1>
          <p class="lead">{logDescription}</p>
          <div class="subscribe">
            <RssLink />
          </div>
          <LogSearch />
          <Show when={!searching()}>
            <Show
              fallback={<p>記事はまだありません。</p>}
              when={pageArticles().length > 0}
            >
              <ArticleList articles={pageArticles()} />
              <Show when={totalPages() > 1}>
                <Pagination
                  currentPage={currentPage()}
                  totalPages={totalPages()}
                />
              </Show>
            </Show>
          </Show>
        </main>
      </Show>
    </Show>
  );
}
