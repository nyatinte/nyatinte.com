import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { favoriteImageSources } from "../src/lib/favorites/image-sources";
import { favoriteImageVariantWidths } from "../src/lib/favorites/image-variants";

for (const src of favoriteImageSources) {
  if (!src.endsWith(".webp")) {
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
