import { expect, test, vi } from "vite-plus/test";
import { skipUnrelatedDocumentTransition } from "./document-transition";

function event(from: string | undefined, to: string | undefined) {
  const skipTransition = vi.fn();
  return {
    event: Object.assign(new Event("pageswap"), {
      activation:
        from && to
          ? {
              entry: { url: `https://nyatinte.com${to}` },
              from: { url: `https://nyatinte.com${from}` },
            }
          : null,
      viewTransition: { skipTransition },
    }),
    skipTransition,
  };
}

test("ページネーションされた一覧から記事への遷移を維持する", () => {
  const { event: ev, skipTransition } = event("/log?page=2", "/log/template");
  skipUnrelatedDocumentTransition(ev);
  expect(skipTransition).not.toHaveBeenCalled();
});

test("記事からページネーションされた一覧への遷移を維持する", () => {
  const { event: ev, skipTransition } = event("/log/template", "/log?page=2");
  skipUnrelatedDocumentTransition(ev);
  expect(skipTransition).not.toHaveBeenCalled();
});

test("ログ一覧のページ間の遷移はスキップする", () => {
  const { event: ev, skipTransition } = event("/log", "/log?page=2");
  skipUnrelatedDocumentTransition(ev);
  expect(skipTransition).toHaveBeenCalledOnce();
});

test("アクティベーション API がないときは何もしない", () => {
  const { event: ev, skipTransition } = event(undefined, undefined);
  skipUnrelatedDocumentTransition(ev);
  expect(skipTransition).not.toHaveBeenCalled();
});

test("アクティベーション URL が URL オブジェクトのときも一覧から記事への遷移を維持する", () => {
  const skipTransition = vi.fn();
  const ev = Object.assign(new Event("pageswap"), {
    activation: {
      entry: { url: new URL("https://nyatinte.com/log/template") },
      from: { url: new URL("https://nyatinte.com/log") },
    },
    viewTransition: { skipTransition },
  });
  skipUnrelatedDocumentTransition(ev);
  expect(skipTransition).not.toHaveBeenCalled();
});
