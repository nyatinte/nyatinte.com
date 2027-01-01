import { mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, test } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import ImageCopyMenu from "./image-copy-menu.svelte";

const props = {
  name: "happy-new-year-2027",
  png: "/new-year-card.png",
  webp: "/new-year-card.webp",
  jpeg: "/new-year-card.jpg",
};

function find<T extends Element>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`${selector} が見つからない`);
  }
  return element;
}

const trigger = () => find<HTMLButtonElement>("button[popovertarget]");
const menu = () => find<HTMLElement>("[popover]");

describe("画像コピーメニュー", () => {
  let component: ReturnType<typeof mount>;

  beforeEach(() => {
    component = mount(ImageCopyMenu, { props, target: document.body });
  });

  afterEach(async () => {
    await unmount(component);
  });

  test("トリガーを押すと3つの項目が開く", async () => {
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);

    await userEvent.click(trigger());

    await expect.poll(() => menu().matches(":popover-open")).toBe(true);
    const items = [...menu().querySelectorAll(".share-action")].map((item) =>
      item.textContent?.trim(),
    );
    expect(items, "項目が3つある").toHaveLength(3);
    expect(items[0], "PNG をコピーする項目がある").toContain("PNG をコピー");
    expect(items[1], "WebP を保存する項目がある").toBe("WebP を保存");
    expect(items[2], "JPEG を保存する項目がある").toBe("JPEG を保存");
  });

  test("保存リンクは拡張子つきのファイル名でダウンロードする", async () => {
    await userEvent.click(trigger());
    await expect.poll(() => menu().matches(":popover-open")).toBe(true);

    const links = [...menu().querySelectorAll("a")];
    expect(
      links.map((link) => link.getAttribute("download")),
      "ダウンロード名に拡張子が付く",
    ).toEqual(["happy-new-year-2027.webp", "happy-new-year-2027.jpg"]);
    expect(
      links.map((link) => link.getAttribute("href")),
      "各形式の画像を指す",
    ).toEqual(["/new-year-card.webp", "/new-year-card.jpg"]);
  });

  test("Esc で閉じる", async () => {
    await userEvent.click(trigger());
    await expect.poll(() => menu().matches(":popover-open")).toBe(true);

    await userEvent.keyboard("{Escape}");

    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
  });
});
