import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { fireAfterNavigate } from "../../routes/layout.browser.stub";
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

  test("遷移中はタイトルが画面外でも隠し、スクロールが止まったら表示する", async () => {
    window.scrollTo({ behavior: "instant", top: 2000 });
    await expect
      .poll(() => bar().hasAttribute("inert"), {
        message: "画面外に出たら表示する",
      })
      .toBe(false);

    fireAfterNavigate("link");
    await expect
      .poll(() => bar().hasAttribute("inert"), {
        message: "遷移中は隠す",
      })
      .toBe(true);

    window.dispatchEvent(new Event("scrollend"));
    await expect
      .poll(() => bar().hasAttribute("inert"), {
        message: "スクロールが止まったら表示する",
      })
      .toBe(false);
  });
});
