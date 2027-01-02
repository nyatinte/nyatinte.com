import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { favorites } from "../src/lib/favorites/favorites";
import { favoriteImageVariantWidths } from "../src/lib/favorites/image-variants";

const sources = new Set<string>();
for (const favorite of favorites) {
  sources.add(favorite.image.src);
  if (favorite.sticker) {
    sources.add(favorite.sticker.src);
  }
  if (favorite.record) {
    sources.add(favorite.record.image.src);
  }
  for (const image of favorite.gallery ?? []) {
    sources.add(image.src);
  }
  for (const link of favorite.links ?? []) {
    if (link.thumbnail) {
      sources.add(link.thumbnail.src);
    }
  }
  for (const section of favorite.sections ?? []) {
    for (const image of section.gallery ?? []) {
      sources.add(image.src);
    }
    for (const link of section.links ?? []) {
      if (link.thumbnail) {
        sources.add(link.thumbnail.src);
      }
    }
  }
}

for (const src of sources) {
  if (!src.startsWith("/images/favorites/") || !src.endsWith(".webp")) {
    continue;
  }
  const path = `static${src}`;
  if (!existsSync(path)) {
    throw new Error(`missing image: ${path}`);
  }
  for (const width of favoriteImageVariantWidths) {
    const output = path.replace(/\.webp$/u, `-${width}.webp`);
    execFileSync("magick", [
      path,
      "-resize",
      `${width}x${width}>`,
      "-quality",
      "80",
      output,
    ]);
  }
}
