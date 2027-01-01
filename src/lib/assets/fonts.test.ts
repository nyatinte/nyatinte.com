import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { fontSubsetHash } from "../../../scripts/font-subset";

test("フォントのサブセットが最新の文字セットと一致する", () => {
  expect(
    readFileSync("src/lib/assets/fonts/subset.sha256", "utf8").trim(),
    "pnpm fonts:subset を実行して再生成する",
  ).toBe(fontSubsetHash());
});
