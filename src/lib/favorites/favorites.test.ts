import { existsSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { favorites } from "./favorites";
import { favoriteImageVariantWidths } from "./image-variants";

test("好きなものの一覧画像と WebP バリアントが揃っている", () => {
  for (const favorite of favorites) {
    const path = `static${favorite.image.src}`;
    expect(existsSync(path), `${favorite.slug}: ${path} を置く`).toBe(true);
    if (!favorite.image.src.endsWith(".webp")) {
      continue;
    }
    for (const width of favoriteImageVariantWidths) {
      const variant = path.replace(/\.webp$/u, `-${width}.webp`);
      expect(
        existsSync(variant),
        `${favorite.slug}: pnpm favorites:images を実行する`,
      ).toBe(true);
    }
  }
});

test("好きなものの slug は重複しない", () => {
  const slugs = favorites.map((favorite) => favorite.slug);
  expect(new Set(slugs).size).toBe(slugs.length);
});
