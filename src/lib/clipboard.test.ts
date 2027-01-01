import { expect, test } from "vite-plus/test";
import { type ClipboardWriter, copyFeedback, copyText } from "./clipboard";

const write: ClipboardWriter = () =>
  Promise.reject(new Error("permission denied"));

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
