import { expect, test } from "vite-plus/test";
import { resolveArticleImage } from "./og-image";

const shared = "https://nyatinte.com/og.png";

test("記事に画像がないときは共通画像を使う", () => {
  expect(resolveArticleImage({ sharedUrl: shared })).toMatchObject({
    height: "630",
    type: "image/png",
    url: shared,
    width: "1200",
  });
});

test("ルート相対の frontmatter 画像を絶対 URL として使う", () => {
  expect(
    resolveArticleImage({
      image: "/images/generated.png",
      sharedUrl: shared,
      title: "題",
    }),
  ).toEqual({
    alt: "題",
    url: "https://nyatinte.com/images/generated.png",
  });
});
