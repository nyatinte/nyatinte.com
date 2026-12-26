import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { loadArticlesFromDirectory } from "../../log/directory";
import { createArticleSearch } from "./articles";
import { createSearchEngine } from "./engine";
import { excerptSegments, extractPlainText } from "./extract";

const directory = "src/lib/server/search";
const module = new WebAssembly.Module(readFileSync(`${directory}/search.wasm`));
const articles = loadArticlesFromDirectory("src/content/log");
const search = createArticleSearch(module, articles);

function slugs(query: string) {
  return search(query)
    .map(({ slug }) => slug)
    .sort();
}

test("search.wasm is built from the committed Blood source", () => {
  const hash = createHash("sha256");
  for (const file of ["package.blood", "search.blood"]) {
    hash.update(readFileSync(`${directory}/blood/${file}`));
  }
  expect(
    readFileSync(`${directory}/search.wasm.source-sha256`, "utf8").trim(),
    "run pnpm search:wasm",
  ).toBe(hash.digest("hex"));
});

function articleBody(slug: string) {
  return articles.find((article) => article.slug === slug)?.body ?? "";
}

test("extracted article text drops Svelte blocks and CSS but keeps prose", () => {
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

test("Latin terms match case-insensitively and keep the original title", () => {
  expect(slugs("Bot")).toEqual(["cua-computer-use", "stay-light-in-ai-era"]);
  expect(slugs("bot")).toEqual(["cua-computer-use", "stay-light-in-ai-era"]);
  expect(search("Cua")[0]?.title).toBe("Cua がなぜ流行っているのか？");
});

test("url-only slug terms do not match article text", () => {
  expect(slugs("stay-light-in-ai-era")).toEqual([]);
});
test("letter-dot-letter and full-width queries match across runtimes", () => {
  expect(slugs("Next.js")).toEqual(["stay-light-in-ai-era"]);
  expect(slugs("index.md")).toEqual(["template"]);
  expect(slugs("V4.1")).toEqual(["stay-light-in-ai-era"]);
  expect(slugs("1.5")).toEqual([]);
  expect(slugs("penAI")).toEqual([]);
  expect(slugs("ｃｕａ")).toEqual(["cua-computer-use"]);
  expect(slugs("ＡＩ")).toEqual(["bloodlang-timeline", "stay-light-in-ai-era"]);
});

test("the template article is searchable through frontmatter, MDX, and paths", () => {
  expect(slugs("frontmatter")).toEqual(["template"]);
  expect(slugs("MDX")).toEqual(["template"]);
  expect(slugs("src/content/log")).toEqual(["template"]);
});

test("negative, UI-chrome, SVX, and CSS queries return no hits", () => {
  const queries = [
    "qwzx",
    "存在しない語",
    "accessibility",
    "Cuaa",
    "テレポート",
    "XPostCard",
    "border-radius",
  ];
  for (const term of queries) {
    expect(slugs(term), term).toEqual([]);
  }
});

test("excerpts mark the matching term inside a short content window", () => {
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

function count(value: string, term: string) {
  const start = /^[a-z0-9]/u.test(term) ? "(?<![a-z0-9])" : "";
  return value.match(new RegExp(`${start}${term}`, "gu"))?.length ?? 0;
}

test("excerpts mark Latin terms only at the start of a word", () => {
  const marked = excerptSegments("details と OpenAI と AI", "ai").filter(
    (segment) => segment.mark,
  );
  expect(marked).toEqual([{ mark: true, text: "AI" }]);
});

test("results match a brute-force scan, including order and the top 10 cut", () => {
  const syllables = [
    "検",
    "索",
    "ab",
    "a",
    "b ",
    "エン",
    "ジン",
    "x",
    "。",
    "ああ",
  ];
  let seed = 1;
  const pick = () => {
    seed = (seed * 48_271) % 2_147_483_647;
    return syllables[seed % syllables.length];
  };
  const text = (length: number) => Array.from({ length }, pick).join("");
  const documents = Array.from({ length: 400 }, (_, id) => ({
    content: text(40 + (id % 90)),
    description: text(6),
    id,
    title: text(4),
  }));
  const engine = createSearchEngine(module, documents);
  const queries = [
    "a",
    "検",
    "ab",
    "検索",
    "エンジン",
    "検索 ab",
    "aba x",
    "索検索",
    "ああ",
    "あああ",
  ];
  for (const query of queries) {
    const terms = query.split(" ");
    const expected = documents
      .map(({ content, description, id, title }) => {
        const scores = terms.map(
          (term) =>
            10 * count(title.trim(), term) +
            3 * count(description.trim(), term) +
            count(content, term),
        );
        return {
          id,
          score: scores.includes(0)
            ? 0
            : scores.reduce((sum, score) => sum + score, 0),
        };
      })
      .filter(({ score }) => score > 0)
      .sort((left, right) => right.score - left.score || left.id - right.id)
      .slice(0, 10)
      .map(({ id }) => id);
    expect(
      engine(query).map(({ id }) => id),
      query,
    ).toEqual(expected);
  }
});

test("the index fits documents with mostly unique characters", () => {
  const documents = Array.from({ length: 200 }, (_, id) => ({
    content: String.fromCodePoint(
      ...Array.from({ length: 100 }, (__, i) => 0x4e_00 + id * 100 + i),
    ),
    description: "",
    id,
    title: "",
  }));
  const engine = createSearchEngine(module, documents);
  expect(engine(documents[7]?.content.slice(0, 5) ?? "")[0]?.id).toBe(7);
});

test("empty, oversized, and malformed queries do not break the engine", () => {
  expect(search("")).toEqual([]);
  expect(search(" \n\t ")).toEqual([]);
  expect(search("あ".repeat(5000))).toEqual([]);
  expect(search(`${"a".repeat(1024)}b`)).toEqual([]);
  expect(search("\uD800")).toEqual([]);
  expect(slugs("ｃｕａ")).toEqual(["cua-computer-use"]);
});
