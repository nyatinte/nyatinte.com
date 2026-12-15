import { createMemo, For, Show } from "solid-js";
import { logPageHref, paginationItems } from "../log/pagination";
import "./pagination.css";

export function Pagination(props: { currentPage: number; totalPages: number }) {
  const pages = createMemo(() => paginationItems(props.totalPages));

  return (
    <nav aria-label="ページネーション" class="pagination">
      <ol role="list">
        <li>
          <Show
            fallback={
              <span aria-disabled="true" class="disabled">
                前へ
              </span>
            }
            when={props.currentPage > 1}
          >
            <a
              aria-label={`前へ（${props.currentPage - 1}ページ目）`}
              href={logPageHref(props.currentPage - 1)}
              rel="prev"
            >
              前へ
            </a>
          </Show>
        </li>
        <For each={pages()}>
          {(page) => (
            <li>
              <Show
                fallback={
                  <a aria-label={`${page}ページ目`} href={logPageHref(page)}>
                    {page}
                  </a>
                }
                when={page === props.currentPage}
              >
                <span aria-current="page">
                  {page}
                  <span class="sr-only">ページ目</span>
                </span>
              </Show>
            </li>
          )}
        </For>
        <li>
          <Show
            fallback={
              <span aria-disabled="true" class="disabled">
                次へ
              </span>
            }
            when={props.currentPage < props.totalPages}
          >
            <a
              aria-label={`次へ（${props.currentPage + 1}ページ目）`}
              href={logPageHref(props.currentPage + 1)}
              rel="next"
            >
              次へ
            </a>
          </Show>
        </li>
      </ol>
    </nav>
  );
}
