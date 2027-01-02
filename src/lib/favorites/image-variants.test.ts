import { expect, test } from "vite-plus/test";
import { favoriteImageSrcSet } from "./image-variants";

const image = (src: string, width = 1280) => ({
  alt: "alt",
  height: width,
  src,
  width,
});

test("好きなものの WebP 画像は すべての幅のバリアントを srcset に含める", () => {
  expect(favoriteImageSrcSet(image("/images/favorites/ramen.webp"))).toBe(
    "/images/favorites/ramen-384.webp 384w, /images/favorites/ramen-480.webp 480w, /images/favorites/ramen-640.webp 640w, /images/favorites/ramen-800.webp 800w, /images/favorites/ramen-960.webp 960w, /images/favorites/ramen-1080.webp 1080w, /images/favorites/ramen.webp 1280w",
  );
});

test("SVG や他のパスの画像には srcset を作らない", () => {
  expect(favoriteImageSrcSet(image("/images/favorites/apple.svg"))).toBe(
    undefined,
  );
  expect(favoriteImageSrcSet(image("/images/works/pogo.webp"))).toBe(undefined);
});
