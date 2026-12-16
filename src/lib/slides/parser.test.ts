import { expect, test } from "vite-plus/test";
import { splitSlides } from "./parser";

test("--- 行でスライドを分割する", () => {
  const slides = splitSlides(
    ["# first", "", "---", "", "# second", "", "---", "", "# third"].join("\n"),
  );

  expect(slides.map((slide) => slide.markdown)).toEqual([
    "# first",
    "# second",
    "# third",
  ]);
});

test("コードフェンス内の --- では分割しない", () => {
  const slides = splitSlides(
    [
      "```ts",
      "const marker = '---';",
      "---",
      "const next = 1;",
      "```",
      "---",
      "~~~",
      "---",
      "~~~",
      "---",
      "# last",
    ].join("\n"),
  );

  expect(slides).toHaveLength(3);
  expect(slides[0]?.markdown).toContain("---\nconst next = 1;");
  expect(slides[1]?.markdown).toBe("~~~\n---\n~~~");
  expect(slides[2]?.markdown).toBe("# last");
});

test.each(["title", "section", "center", "bullets", "code", "scene", "refs"])(
  "layout: %s を読み取って本文から取り除く",
  (layout) => {
    const slides = splitSlides(`layout: ${layout}\n\n# heading`);

    expect(slides).toEqual([{ layout, markdown: "# heading" }]);
  },
);

test("layout 行がなければ bullets になる", () => {
  const slides = splitSlides("\n# heading\n\n- item");

  expect(slides).toEqual([
    { layout: "bullets", markdown: "# heading\n\n- item" },
  ]);
});

test("知らないレイアウト名はエラーになる", () => {
  expect(() => splitSlides("layout: unknown\n\n# heading")).toThrow(
    "Unknown slide layout: unknown",
  );
});

test("バッククォートを含む行はコードフェンスを開始しない", () => {
  const slides = splitSlides("```inline```\n\n---\n\n# next");

  expect(slides).toHaveLength(2);
  expect(slides[0]?.markdown).toBe("```inline```");
  expect(slides[1]?.markdown).toBe("# next");
});

test("先頭の空行のあとに書いた layout 行も読み取る", () => {
  const slides = splitSlides("\n\nlayout: center\n# heading");

  expect(slides).toEqual([{ layout: "center", markdown: "# heading" }]);
});
