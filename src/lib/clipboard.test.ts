import { afterEach, expect, test, vi } from "vite-plus/test";
import {
  type ClipboardWriter,
  copyFeedback,
  copyPng,
  copyText,
} from "./clipboard";

const write: ClipboardWriter = () =>
  Promise.reject(new Error("permission denied"));

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubImageClipboard(response: Response) {
  const written: Array<Blob> = [];
  vi.stubGlobal(
    "ClipboardItem",
    function ClipboardItem(data: Record<string, Promise<Blob>>) {
      return { data };
    },
  );
  vi.stubGlobal("navigator", {
    clipboard: {
      write: async ([item]: [{ data: Record<string, Promise<Blob>> }]) => {
        const blob = await item.data["image/png"];
        if (blob) {
          written.push(blob);
        }
      },
    },
  });
  vi.stubGlobal("fetch", () => Promise.resolve(response));
  return written;
}

test("PNG 画像をクリップボードへ書き込める", async () => {
  const written = stubImageClipboard(
    new Response("png", { headers: { "Content-Type": "image/png" } }),
  );

  await expect(copyPng("/card.png")).resolves.toBe(copyFeedback.success);
  expect(written.map((blob) => blob.type)).toEqual(["image/png"]);
});

test("画像を取得できなければ失敗を知らせる", async () => {
  const written = stubImageClipboard(new Response(null, { status: 404 }));

  await expect(copyPng("/card.png")).resolves.toBe(copyFeedback.failure);
  expect(written).toEqual([]);
});

test("クリップボードへ書き込めたら成功を知らせる", async () => {
  const written: Array<string> = [];
  const message = await copyText("https://nyatinte.com/log/a", (text) => {
    written.push(text);
    return Promise.resolve();
  });

  expect(written).toEqual(["https://nyatinte.com/log/a"]);
  expect(message).toBe(copyFeedback.success);
});

test("Promise で渡したテキストも書き込める", async () => {
  const written: Array<string> = [];
  const message = await copyText(
    Promise.resolve("https://nyatinte.com/log/a"),
    (text) => {
      written.push(text);
      return Promise.resolve();
    },
  );

  expect(written).toEqual(["https://nyatinte.com/log/a"]);
  expect(message).toBe(copyFeedback.success);
});

test("書き込みが拒否されたら失敗を知らせる", async () => {
  await expect(copyText("https://nyatinte.com/log/a", write)).resolves.toBe(
    copyFeedback.failure,
  );
});

test("navigator.clipboard が無い環境では失敗を知らせる", async () => {
  expect(navigator.clipboard).toBeUndefined();

  await expect(copyText("https://nyatinte.com/log/a")).resolves.toBe(
    copyFeedback.failure,
  );
});
