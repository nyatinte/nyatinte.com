import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vite-plus/test";

type ThemeDataset = {
  homeTheme?: string;
};

const html = readFileSync(
  new URL("./layouts/BaseLayout.astro", import.meta.url),
  "utf8",
);
const bootstrap = html.match(/<script is:inline>([\s\S]*?)<\/script>/u)?.[1];

test.each([
  ["light", "light"],
  ["dark", "dark"],
  ["invalid", undefined],
  [null, undefined],
])("保存された有効なテーマだけを復元する: %s", (saved, expected) => {
  expect(bootstrap).toBeDefined();
  const dataset: ThemeDataset = {};
  runInNewContext(bootstrap as string, {
    document: { documentElement: { dataset } },
    localStorage: { getItem: () => saved },
  });
  expect(dataset.homeTheme).toBe(expected);
});

test.each([
  [
    "getItem",
    {
      getItem: () => {
        throw new Error("Storage blocked");
      },
    },
  ],
  ["the storage getter", undefined],
])("%s が使えないときも通常どおり描画する", (_name, storage) => {
  expect(bootstrap).toBeDefined();
  const context = { document: { documentElement: { dataset: {} } } };
  if (storage) {
    Object.assign(context, { localStorage: storage });
  } else {
    Object.defineProperty(context, "localStorage", {
      get() {
        throw new Error("Storage blocked");
      },
    });
  }
  expect(() => runInNewContext(bootstrap as string, context)).not.toThrow();
});
