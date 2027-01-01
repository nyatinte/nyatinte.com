import type { FavoriteImage } from "./favorites";

const variantPattern = /^\/images\/favorites\/([a-z0-9-]+)\.webp$/u;

export function favoriteImageSrcSet(image: FavoriteImage) {
  const match = variantPattern.exec(image.src);
  if (!match) {
    return;
  }
  const base = `/images/favorites/${match[1]}`;
  return `${base}-480.webp 480w, ${base}-800.webp 800w, ${image.src} ${image.width}w`;
}
