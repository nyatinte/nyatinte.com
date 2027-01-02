import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import ArticleMiniHeader from "./article-mini-header.svelte";

const title = "記事のタイトル";

function find<T extends Element>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`${selector} が見つからない`);
  }
  return element;
}

const bar = () => find<HTMLElement>(".mini-header");
const progress = () =>
  new DOMMatrix(getComputedStyle(bar(), "::after").transform).a;
const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

async function nextPaint() {
  await nextFrame();
  await nextFrame();
}

describe("記事のミニヘッダー", () => {
  let component: ReturnType<typeof mount>;
  let heading: HTMLHeadingElement;
  let spacer: HTMLDivElement;

  beforeEach(() => {
    heading = document.createElement("h1");
    heading.textContent = title;
    spacer = document.createElement("div");
    spacer.style.blockSize = "3000px";
    // Wrangler が生成する worker-configuration.d.ts の Element.append と DOM の append が衝突するため insertBefore を使う
    document.body.insertBefore(heading, null);
    document.body.insertBefore(spacer, null);
    component = mount(ArticleMiniHeader, {
      props: { heading, title },
      target: document.body,
    });
  });

  afterEach(async () => {
    await unmount(component);
    heading.remove();
    spacer.remove();
    window.scrollTo({ behavior: "instant", top: 0 });
  });

  test("記事タイトルが画面外に出ると表示し、戻ると隠す", async () => {
    await expect
      .poll(() => bar().hasAttribute("inert"), {
        message: "上部では隠れている",
      })
      .toBe(true);
    expect(getComputedStyle(bar()).visibility, "上部では見えない").toBe(
      "hidden",
    );

    window.scrollTo({ behavior: "instant", top: 2000 });

    await expect
      .poll(() => bar().hasAttribute("inert"), {
        message: "タイトルが画面外に出たら表示する",
      })
      .toBe(false);
    await expect
      .poll(() => getComputedStyle(bar()).visibility, {
        message: "表示中は見える",
      })
      .toBe("visible");

    expect(find(".mini-header a").getAttribute("href")).toBe("/log");
    expect(find(".mini-header .title").textContent).toBe(title);

    window.scrollTo({ behavior: "instant", top: 0 });

    await expect
      .poll(() => bar().hasAttribute("inert"), {
        message: "タイトルが戻ったら隠す",
      })
      .toBe(true);
    await expect
      .poll(() => getComputedStyle(bar()).visibility, {
        message: "隠れたら見えない",
      })
      .toBe("hidden");
  });

  test("X のポストの高さが変わっても読み進めた線は動かず、末尾で端まで届く", async () => {
    const posts = [0, 1].map(() => {
      const post = document.createElement("div");
      post.className = "x-post";
      post.style.blockSize = "625px";
      document.body.insertBefore(post, spacer);
      return post;
    });
    try {
      window.scrollTo({ behavior: "instant", top: 300 });
      await expect
        .poll(progress, { message: "スクロールした分だけ伸びる" })
        .toBeGreaterThan(0.05);
      const before = progress();

      posts[1].style.blockSize = "1500px";
      window.dispatchEvent(new Event("scroll"));
      await nextPaint();
      expect(progress(), "ポストが伸びても動かない").toBeCloseTo(before, 4);

      posts[1].style.blockSize = "200px";
      window.dispatchEvent(new Event("scroll"));
      await nextPaint();
      expect(progress(), "ポストが縮んでも動かない").toBeCloseTo(before, 4);

      window.scrollTo({
        behavior: "instant",
        top: document.documentElement.scrollHeight,
      });
      await expect
        .poll(progress, { message: "末尾で端まで届く" })
        .toBeCloseTo(1, 2);
    } finally {
      for (const post of posts) {
        post.remove();
      }
    }
  });
});
