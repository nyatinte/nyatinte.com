import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { startImageCopyMenu } from "./image-copy-menu";

const pngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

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
  let root: HTMLDivElement;

  beforeEach(() => {
    root = document.createElement("div");
    root.className = "prose";
    root.innerHTML = `
      <button class="share-action" popovertarget="test-image-copy-menu" type="button">
        画像をコピー・保存
      </button>
      <div class="menu" id="test-image-copy-menu" popover="auto">
        <button class="share-action" data-image-copy-png="${pngDataUrl}" type="button">
          <span aria-hidden="true" class="share-action-icon"></span>
          <span class="share-action-labels">
            <span class="share-action-label is-current">PNG をコピー</span>
            <span aria-hidden="true" class="share-action-label">コピーしました</span>
            <span aria-hidden="true" class="share-action-label">コピーできませんでした</span>
          </span>
        </button>
        <p aria-live="polite" class="share-action-status"></p>
        <a class="share-action" download="happy-new-year-2027.webp" href="/new-year-card.webp">WebP を保存</a>
        <a class="share-action" download="happy-new-year-2027.jpg" href="/new-year-card.jpg">JPEG を保存</a>
      </div>
    `;
    document.body.append(root);
    startImageCopyMenu();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    root.remove();
  });

  test("トリガーを押すと 3 つの項目が開く", async () => {
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);

    await userEvent.click(trigger());

    await expect.poll(() => menu().matches(":popover-open")).toBe(true);
    const items = [...menu().querySelectorAll(".share-action")].map((item) =>
      item.textContent?.trim(),
    );
    expect(items, "項目が 3 つある").toHaveLength(3);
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

  test("保存を選ぶと閉じる", async () => {
    await userEvent.click(trigger());
    await expect.poll(() => menu().matches(":popover-open")).toBe(true);
    const link = find<HTMLAnchorElement>("[popover] a");
    link.addEventListener("click", (event) => {
      event.preventDefault();
    });

    await userEvent.click(link);

    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
  });

  test("PNG をコピーできたら知らせてから閉じる", async () => {
    vi.spyOn(navigator.clipboard, "write").mockResolvedValue();
    await userEvent.click(trigger());

    await userEvent.click(find("[popover] button"));

    await expect
      .poll(() => find("[popover] .is-current").textContent)
      .toBe("コピーしました");
    expect(menu().matches(":popover-open"), "知らせる間は開いている").toBe(
      true,
    );
    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
  });

  test("コピーに失敗したら開いたままにする", async () => {
    vi.spyOn(navigator.clipboard, "write").mockRejectedValue(
      new Error("permission denied"),
    );
    await userEvent.click(trigger());

    await userEvent.click(find("[popover] button"));

    await expect
      .poll(() => find("[popover] .is-current").textContent)
      .toBe("コピーできませんでした");
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
    expect(menu().matches(":popover-open"), "失敗を読める").toBe(true);
  });

  test("Esc で閉じる", async () => {
    await userEvent.click(trigger());
    await expect.poll(() => menu().matches(":popover-open")).toBe(true);

    await userEvent.keyboard("{Escape}");

    await expect.poll(() => menu().matches(":popover-open")).toBe(false);
  });
});
