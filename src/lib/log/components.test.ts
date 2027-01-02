import { expect, test } from "vite-plus/test";
import { loadArticleComponent } from "./components";

test("存在しないスラッグの記事コンポーネントは null を返す", async () => {
  expect(await loadArticleComponent("missing")).toBeNull();
});
