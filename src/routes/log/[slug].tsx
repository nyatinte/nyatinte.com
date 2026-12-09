import { defineFileRoute } from "@solidjs/router/fs";
import linkIcon from "@tabler/icons/outline/link.svg?url";
import { useParams } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { createEffect, createMemo, lazy, Show } from "solid-js";
import { ArticleBody } from "../../lib/components/article-body";
import { ArticleShare } from "../../lib/components/article-share";
import { ArticleToc } from "../../lib/components/article-toc";
import { CopyMarkdownButton } from "../../lib/components/copy-mdx-button";
import { JsonLd } from "../../lib/components/json-ld";
import { PageMeta } from "../../lib/components/page-meta";
import { RssLink } from "../../lib/components/rss-link";
import type { ArticlePageData } from "../../lib/log/article-data";
import { useArticleStatus } from "../../lib/log/article-status";
import { articleComponent } from "../../lib/log/components";
import { formatLogDate } from "../../lib/log/format-date";
import { resolveArticleImage } from "../../lib/log/og-image";
import { getArticlePage } from "../../lib/log/queries";
import {
  articleDateTransitionName,
  articleTransitionName,
} from "../../lib/log/view-transition";
import { canonicalSiteUrl } from "../../lib/server/agent-ready/constants";
import { createArticleJsonLd } from "../../lib/server/agent-ready/json-ld";
import { resolvePageOgImage } from "../../lib/server/og-image";
import "./article.css";

const ArticleErrorPage = lazy(() => import("../../lib/components/error-page"), {
  export: "ErrorPage",
});

const PreviewEdit = __PREVIEW_EDIT__
  ? lazy(() => import("../../lib/components/preview-edit"))
  : undefined;

export const route = defineFileRoute("/log/:slug", {
  preload: ({ params }) => getArticlePage(params.slug ?? "", __PREVIEW_EDIT__),
});

function ArticleNotFound(props: { slug: string }) {
  const status = useArticleStatus();
  httpStatus(404);
  createEffect(
    () => props.slug,
    (slug) => {
      status.setMissingSlug(slug);
    },
  );
  return <ArticleErrorPage code="NOT_FOUND" message="記事が見つかりません。" />;
}

function ArticleView(props: { article: ArticlePageData }) {
  const status = useArticleStatus();
  createEffect(
    () => undefined,
    () => {
      status.setMissingSlug(null);
    },
  );
  const canonicalUrl = canonicalSiteUrl(`/log/${props.article.slug}`);
  const Body = articleComponent(props.article.slug);

  return (
    <>
      <JsonLd graphs={createArticleJsonLd(props.article)} />
      <PageMeta
        canonicalUrl={canonicalUrl}
        description={props.article.description}
        image={resolveArticleImage({
          image: props.article.image,
          sharedUrl: resolvePageOgImage(),
          title: props.article.title,
        })}
        ogType="article"
        title={`${props.article.title} | nyatinte.com`}
      />
      <div class="layout article-page">
        <main class="article">
          <div class="article-header">
            <p class="back">
              <a href="/log">ログへ</a>
            </p>
            <h1
              style={{
                "view-transition-name": articleTransitionName(
                  props.article.slug,
                ),
              }}
            >
              {props.article.title}
            </h1>
            <div class="article-meta">
              <div class="dates">
                <time
                  datetime={props.article.date}
                  style={{
                    "view-transition-name": articleDateTransitionName(
                      props.article.slug,
                    ),
                  }}
                >
                  {formatLogDate(props.article.date)}
                </time>
                <Show when={props.article.updated}>
                  {(updated) => (
                    <p class="updated">
                      更新{" "}
                      <time datetime={updated()}>
                        {formatLogDate(updated())}
                      </time>
                    </p>
                  )}
                </Show>
              </div>
              <CopyMarkdownButton slug={props.article.slug} />
            </div>
          </div>
          <div class="article-body">
            {PreviewEdit ? (
              <PreviewEdit
                extension={props.article.extension}
                slug={props.article.slug}
                source={props.article.source ?? ""}
              />
            ) : null}
            <p class="description">{props.article.description}</p>
            <Show when={Body}>
              {(component) => (
                <div
                  class="prose"
                  style={{ "--heading-anchor-icon": `url("${linkIcon}")` }}
                >
                  <ArticleBody
                    component={component()}
                    headings={props.article.headings}
                  />
                </div>
              )}
            </Show>
            <ArticleShare title={props.article.title} url={canonicalUrl} />
            <div class="subscribe">
              <RssLink />
            </div>
          </div>
        </main>
        <Show when={props.article.headings.length > 0}>
          <ArticleToc headings={props.article.headings} />
        </Show>
      </div>
    </>
  );
}

export default function ArticlePage() {
  const params = useParams();
  const article = createMemo(() =>
    getArticlePage(params.slug ?? "", __PREVIEW_EDIT__),
  );

  return (
    <Show
      fallback={<ArticleNotFound slug={params.slug ?? ""} />}
      keyed
      when={article()}
    >
      {(current) => <ArticleView article={current} />}
    </Show>
  );
}
