import { expect, test } from "vite-plus/test";
import { create, loadBinarySync, search } from "zbsearch";
import { loadArticlesFromDirectory } from "../log/directory";
import { buildZbSearchIndex } from "./zb-build";
import { excerptSegments, extractPlainText } from "./zb-extract";
import {
  createSearchTokenizer,
  ZB_SCHEMA,
  ZB_SEARCH_PROPERTIES,
} from "./zb-schema";

const articles = loadArticlesFromDirectory("src/content/log");
const index = buildZbSearchIndex("src/content/log");
const database = create({
  components: { tokenizer: createSearchTokenizer() },
  schema: ZB_SCHEMA,
});
loadBinarySync(database, index.bytes);

async function hits(query: string) {
  const result = await search(database, {
    limit: 10,
    properties: [...ZB_SEARCH_PROPERTIES],
    term: query,
    threshold: 0,
  });
  return result.hits;
}

function slugs(query: string) {
  return hits(query).then((results) => results.map((hit) => hit.id).sort());
}

function articleBody(slug: string) {
  return articles.find((article) => article.slug === slug)?.body ?? "";
}

test("抽出した記事テキストは Svelte ブロックと CSS を落とし、本文は残す", () => {
  const stay = extractPlainText(articleBody("stay-light-in-ai-era"));
  const cua = extractPlainText(articleBody("cua-computer-use"));

  for (const text of [stay, cua]) {
    expect(text).not.toContain("<style");
    expect(text).not.toContain("<script");
    expect(text).not.toContain("XPostCard");
    expect(text).not.toContain("border-radius");
    expect(text).not.toContain("import ");
  }
  expect(stay).toContain("AI をはじめとした技術の進化が");
  expect(stay).toContain("Claude Code に Code Mode 来たんだ");
  expect(stay).not.toContain(":::");
  expect(cua).toContain("デスクトップ操作");
});

test("バイナリインデックスはラウンドトリップし、ラテン文字の語を大文字小文字を区別せずに一致させる", async () => {
  expect(index.recordCount).toBe(articles.length);
  expect(index.bytes.byteLength).toBeGreaterThan(0);
  expect(await slugs("Bot")).toEqual([
    "cua-computer-use",
    "stay-light-in-ai-era",
  ]);
  expect(await slugs("bot")).toEqual([
    "cua-computer-use",
    "stay-light-in-ai-era",
  ]);
});

test("検索結果は元のタイトルの大文字小文字を保つ", async () => {
  const [hit] = await hits("Cua");
  expect(hit.document.title).toBe("Cua がなぜ流行っているのか？");
});

test("URL のスラッグだけにある語は記事本文に一致しない", async () => {
  expect(await slugs("stay-light-in-ai-era")).toEqual([]);
});
test("文字ドット文字や全角のクエリもランタイムをまたいで一致する", async () => {
  expect(await slugs("Next.js")).toEqual([
    "bloodlang-timeline",
    "stay-light-in-ai-era",
  ]);
  expect(await slugs("index.md")).toEqual(["template"]);
  expect(await slugs("V4.1")).toEqual(["stay-light-in-ai-era"]);
  expect(await slugs("1.5")).toEqual([]);
  expect(await slugs("ｃｕａ")).toEqual(["cua-computer-use"]);
  expect(await slugs("ＡＩ")).toEqual([
    "bloodlang-timeline",
    "stay-light-in-ai-era",
  ]);
});

test("template 記事は frontmatter やパスから検索できる", async () => {
  expect(await slugs("frontmatter")).toEqual(["template"]);
  expect(await slugs("src/content/log")).toEqual(["template"]);
});

test("関係のない語、UI の文言、SVX、CSS のクエリはヒットしない", async () => {
  const queries = [
    "qwzx",
    "存在しない語",
    "accessibility",
    "Cuaa",
    "テレポート",
    "XPostCard",
    "border-radius",
    "Markdown をコピー",
  ];
  const matches = await Promise.all(queries.map((term) => slugs(term)));
  for (const [position, term] of queries.entries()) {
    expect(matches[position], term).toEqual([]);
  }
});

test("抜粋は短い本文ウィンドウ内で一致した語にマークを付ける", () => {
  const segments = excerptSegments(
    "Computer Use などは以前からある概念なので、Cua の何が差別化点なのか。",
    "Cua",
  );
  const marked = segments.filter((segment) => segment.mark);
  expect(marked.length).toBeGreaterThan(0);
  expect(
    marked
      .map((segment) => segment.text)
      .join("")
      .toLowerCase(),
  ).toBe("cua");
  expect(segments.map((segment) => segment.text).join("")).toContain(
    "Computer Use",
  );
});
