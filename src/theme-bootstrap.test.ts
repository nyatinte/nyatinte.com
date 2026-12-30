import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vite-plus/test";

type ThemeDataset = {
  homeTheme?: string;
};

const html = readFileSync(new URL("./app.html", import.meta.url), "utf8");
const bootstrap = html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/u)?.[1];

test.each([
  ["light", "light"],
  ["dark", "dark"],
  ["invalid", undefined],
  [null, undefined],
])("restores only valid saved themes: %s", (saved, expected) => {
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
])("renders normally when %s is unavailable", (_name, storage) => {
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
