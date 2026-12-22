import { expect, test } from "vite-plus/test";
import { moveSlidePosition } from "./navigation";

const stepCounts = [0, 2, 0];

test("ステップが残っていれば同じページでステップを進める", () => {
  expect(moveSlidePosition({ page: 2, step: 0 }, 1, stepCounts)).toEqual({
    page: 2,
    step: 1,
  });
});

test("最後のステップのあとは次のページの最初に進む", () => {
  expect(moveSlidePosition({ page: 2, step: 2 }, 1, stepCounts)).toEqual({
    page: 3,
    step: 0,
  });
});

test("戻るときは前のページの最後のステップに戻る", () => {
  expect(moveSlidePosition({ page: 3, step: 0 }, -1, stepCounts)).toEqual({
    page: 2,
    step: 2,
  });
});

test("同じページ内ではステップを1つ戻す", () => {
  expect(moveSlidePosition({ page: 2, step: 2 }, -1, stepCounts)).toEqual({
    page: 2,
    step: 1,
  });
});

test("最初と最後では動かない", () => {
  expect(moveSlidePosition({ page: 1, step: 0 }, -1, stepCounts)).toEqual({
    page: 1,
    step: 0,
  });
  expect(moveSlidePosition({ page: 3, step: 0 }, 1, stepCounts)).toEqual({
    page: 3,
    step: 0,
  });
});
