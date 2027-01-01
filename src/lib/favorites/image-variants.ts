import type { FavoriteImage } from "./favorites";

const variantPattern = /^\/images\/favorites\/([a-z0-9-]+)\.webp$/u;

export function favoriteImageSrcSet(image: FavoriteImage) {
  const match = variantPattern.exec(image.src);
  if (!match) {
    return;
  }
  const base = `/images/favorites/${match[1]}`;
  return `${base}-480.webp 480w, ${base}-640.webp 640w, ${base}-800.webp 800w, ${base}-960.webp 960w, ${base}-1080.webp 1080w, ${image.src} ${image.width}w`;
}
