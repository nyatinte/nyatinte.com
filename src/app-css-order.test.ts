import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";

const importPattern = /^\s*import\s+(?:[^"'`]*?\s+from\s+)?["']([^"']+)["']/mu;

const appSource = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");

test("theme-transition.css が最初の import である", () => {
  const firstImport = appSource.match(importPattern)?.[1];
  expect(firstImport).toBe("./lib/styles/theme-transition.css");
});
