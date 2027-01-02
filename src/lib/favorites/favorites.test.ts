import { existsSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { favorites } from "./favorites";
import { favoriteImageSources } from "./image-sources";
import { favoriteImageSrcSet } from "./image-variants";

test.each([...favoriteImageSources])("%s と各幅の画像がある", (src) => {
  expect(existsSync(`static${src}`), `static${src} を置く`).toBe(true);
  if (!src.endsWith(".webp")) {
    return;
  }
  const srcSet = favoriteImageSrcSet({ alt: "", height: 1, src, width: 1 });
  expect(srcSet, "ファイル名は英小文字・数字・ハイフンにする").toBeDefined();
  for (const candidate of srcSet?.split(", ") ?? []) {
    expect(
      existsSync(`static${candidate.split(" ")[0]}`),
      "pnpm favorites:images を実行する",
    ).toBe(true);
  }
});

test("好きなものの slug は重複しない", () => {
  const slugs = favorites.map(({ slug }) => slug);
  expect(new Set(slugs).size).toBe(slugs.length);
});
