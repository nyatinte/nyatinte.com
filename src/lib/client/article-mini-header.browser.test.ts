import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { startArticleMiniHeader } from "./article-mini-header";

const title = "記事のタイトル";

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  .mini-header {
    position: fixed;
    inset: 0 0 auto;
    visibility: hidden;
    opacity: 0;
  }
  .mini-header[data-visible] {
    visibility: visible;
    opacity: 1;
  }
  .mini-header::after {
    content: "";
    transform: scaleX(var(--reading-progress));
  }
`);

function find<T extends Element>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`${selector} が見つからない`);
  }
  return element;
}

const bar = () => find<HTMLElement>(".mini-header");

describe("記事のミニヘッダー", () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    document.adoptedStyleSheets = [sheet];
    root = document.createElement("div");
    root.innerHTML = `
      <header class="mini-header" inert>
        <a href="/log">一覧</a>
        <span class="title">${title}</span>
      </header>
      <div class="article-header"><h1>${title}</h1></div>
      <div style="block-size: 3000px"></div>
    `;
    document.body.append(root);
    startArticleMiniHeader();
  });

  afterEach(() => {
    root.remove();
    document.adoptedStyleSheets = [];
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

  test("X のポストの高さが変わっても、読み進めた線の長さは変わらない", async () => {
    const post = document.createElement("div");
    post.className = "x-post";
    post.style.blockSize = "600px";
    document.body.insertBefore(post, null);
    const { clientHeight, scrollHeight } = document.documentElement;
    const expected = 1000 / (scrollHeight - clientHeight);

    post.style.blockSize = "1500px";
    window.scrollTo({ behavior: "instant", top: 1000 });

    await expect
      .poll(() => new DOMMatrix(getComputedStyle(bar(), "::after").transform).a)
      .toBeCloseTo(expected, 3);
    post.remove();
  });
});
