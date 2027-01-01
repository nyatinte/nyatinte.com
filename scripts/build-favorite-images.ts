import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { favorites } from "../src/lib/favorites/favorites";

const widths = [480, 800];
const sources = new Set<string>();
for (const favorite of favorites) {
  sources.add(favorite.image.src);
  if (favorite.sticker) {
    sources.add(favorite.sticker.src);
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
  for (const width of widths) {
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
