import type { FavoriteImage } from "./favorites";

const variantPattern = /^\/images\/favorites\/([a-z0-9-]+)\.webp$/u;

export const favoriteImageVariantWidths = [384, 480, 640, 800, 960, 1080];

export function favoriteImageSrcSet(image: FavoriteImage) {
  const match = variantPattern.exec(image.src);
  if (!match) {
    return;
  }
  const base = `/images/favorites/${match[1]}`;
  const variants = favoriteImageVariantWidths
    .map((width) => `${base}-${width}.webp ${width}w`)
    .join(", ");
  return `${variants}, ${image.src} ${image.width}w`;
}
